import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CLASS_IDS, normalizeClassList } from '../data/classes';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BoardSize,
  ClassId,
  ClassRoom,
  PersonalRecord,
  QuestionItem,
  ThemeId,
  TopicId,
} from '../types';

// Blueprint-synchronized validation constants (from firebase-blueprint.json)
const MAX_ID_LEN = 128;
const MAX_DISPLAY_NAME_LEN = 80;
const MAX_QUESTION_LEN = 240;
const MAX_ANSWER_LEN = 120;
const MAX_SCOPE_ID_LEN = 64;
const MAX_CLASS_NAME_LEN = 40;
const MAX_CLASS_SHORT_LEN = 16;
const MAX_CLASS_NOTE_LEN = 160;
const MAX_STUDENT_NAME_LEN = 60;
const VALID_THEMES: ThemeId[] = ['chalkboard', 'ocean', 'cosmos', 'library', 'aurora'];
const VALID_TOPICS: TopicId[] = ['hinh-hoc', 'so-nguyen', 'ucln-bcnn', 'phan-so', 'tim-x'];

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, MAX_ID_LEN);
  if (cleaned.length > 0) return cleaned;
  return `${fallbackPrefix}_${Date.now()}`;
}

function clampString(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function ensureValidTheme(themeId: ThemeId): ThemeId {
  return VALID_THEMES.includes(themeId) ? themeId : 'chalkboard';
}

function ensureValidTopic(topicId: TopicId): TopicId {
  return VALID_TOPICS.includes(topicId) ? topicId : 'hinh-hoc';
}

function ensureValidClassId(classId: string): ClassId {
  return CLASS_IDS.includes(classId as ClassId) ? (classId as ClassId) : '6-1';
}

function serializeClassRoomPayload(classRoom: ClassRoom) {
  const safeClassId = ensureValidClassId(classRoom.id);
  const normalizedStudents = classRoom.students.slice(0, 5).map((s, idx) => ({
    id: sanitizeFirestoreId(s.id || `${safeClassId}_s${idx + 1}`, 's').slice(0, 32),
    name: clampString(s.name, MAX_STUDENT_NAME_LEN, `Học sinh ${idx + 1}`),
    bonusPoints: clampInt(s.bonusPoints, 0, 100000),
    matchesWon: clampInt(s.matchesWon, 0, 100000),
  }));

  while (normalizedStudents.length < 5) {
    const idx = normalizedStudents.length + 1;
    normalizedStudents.push({
      id: `${safeClassId}_s${idx}`,
      name: `Học sinh ${idx}`,
      bonusPoints: 0,
      matchesWon: 0,
    });
  }

  return {
    classId: safeClassId,
    name: clampString(classRoom.name, MAX_CLASS_NAME_LEN, `Lớp ${safeClassId.replace('-', '/')}`),
    shortName: clampString(classRoom.shortName, MAX_CLASS_SHORT_LEN, safeClassId.replace('-', '/')),
    competitionPoints: clampInt(classRoom.competitionPoints, 0, 100000),
    wins: clampInt(classRoom.wins, 0, 100000),
    gamesPlayed: clampInt(classRoom.gamesPlayed, 0, 100000),
    note: classRoom.note.trim().slice(0, MAX_CLASS_NOTE_LEN),
    students: normalizedStudents,
  };
}

export async function ensureUserProfile(
  user: User,
  fallbackTheme: ThemeId,
  fallbackMuted: boolean
): Promise<{ themeId: ThemeId; isMuted: boolean }> {
  const uid = sanitizeFirestoreId(user.uid, 'user');
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const themeId =
        typeof data.themeId === 'string' && VALID_THEMES.includes(data.themeId as ThemeId)
          ? (data.themeId as ThemeId)
          : ensureValidTheme(fallbackTheme);
      const isMuted = typeof data.isMuted === 'boolean' ? data.isMuted : fallbackMuted;
      return { themeId, isMuted };
    }

    const safeTheme = ensureValidTheme(fallbackTheme);
    const safeName = clampString(user.displayName || 'Giáo viên', MAX_DISPLAY_NAME_LEN, 'Giáo viên');

    await setDoc(ref, {
      uid,
      displayName: safeName,
      themeId: safeTheme,
      isMuted: Boolean(fallbackMuted),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { themeId: safeTheme, isMuted: Boolean(fallbackMuted) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferencesInCloud(
  uid: string,
  patch: { themeId?: ThemeId; isMuted?: boolean }
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);

  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.themeId !== undefined) {
    payload.themeId = ensureValidTheme(patch.themeId);
  }
  if (patch.isMuted !== undefined) {
    payload.isMuted = Boolean(patch.isMuted);
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserQuestions(
  uid: string,
  onQuestions: (items: QuestionItem[]) => void,
  onError?: (err: Error) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/questions`;
  const q = query(collection(db, 'users', safeUid, 'questions'), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: QuestionItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          typeof data.question === 'string' &&
          typeof data.answer === 'string' &&
          typeof data.topicId === 'string' &&
          VALID_TOPICS.includes(data.topicId as TopicId)
        ) {
          parsed.push({
            id: docSnap.id,
            topicId: data.topicId as TopicId,
            question: data.question,
            answer: data.answer,
          });
        }
      });
      onQuestions(parsed);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function createUserQuestionInCloud(
  uid: string,
  item: QuestionItem
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeQId = sanitizeFirestoreId(item.id, 'q');
  const path = `users/${safeUid}/questions/${safeQId}`;
  const ref = doc(db, 'users', safeUid, 'questions', safeQId);

  try {
    await setDoc(ref, {
      ownerId: safeUid,
      topicId: ensureValidTopic(item.topicId),
      question: clampString(item.question, MAX_QUESTION_LEN, '?'),
      answer: clampString(item.answer, MAX_ANSWER_LEN, '?'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserQuestionInCloud(
  uid: string,
  item: QuestionItem
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeQId = sanitizeFirestoreId(item.id, 'q');
  const path = `users/${safeUid}/questions/${safeQId}`;
  const ref = doc(db, 'users', safeUid, 'questions', safeQId);

  try {
    await updateDoc(ref, {
      topicId: ensureValidTopic(item.topicId),
      question: clampString(item.question, MAX_QUESTION_LEN, '?'),
      answer: clampString(item.answer, MAX_ANSWER_LEN, '?'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserQuestionInCloud(
  uid: string,
  questionId: string
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeQId = sanitizeFirestoreId(questionId, 'q');
  const path = `users/${safeUid}/questions/${safeQId}`;
  const ref = doc(db, 'users', safeUid, 'questions', safeQId);

  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncQuestionBankToCloud(
  uid: string,
  nextQuestions: QuestionItem[],
  existingCloudIds: string[]
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/questions`;

  const nextIdSet = new Set(nextQuestions.map((q) => sanitizeFirestoreId(q.id, 'q')));
  const idsToDelete = existingCloudIds.filter((id) => !nextIdSet.has(id));

  type BatchOp =
    | { type: 'delete'; id: string }
    | { type: 'set'; id: string; item: QuestionItem; isUpdate: boolean };

  const existingSet = new Set(existingCloudIds);
  const ops: BatchOp[] = [
    ...idsToDelete.map((id) => ({ type: 'delete' as const, id })),
    ...nextQuestions.map((item) => {
      const safeId = sanitizeFirestoreId(item.id, 'q');
      return {
        type: 'set' as const,
        id: safeId,
        item,
        isUpdate: existingSet.has(safeId),
      };
    }),
  ];

  try {
    const CHUNK_SIZE = 350;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, 'users', safeUid, 'questions', op.id);
        if (op.type === 'delete') {
          batch.delete(ref);
        } else if (op.isUpdate) {
          batch.update(ref, {
            topicId: ensureValidTopic(op.item.topicId),
            question: clampString(op.item.question, MAX_QUESTION_LEN, '?'),
            answer: clampString(op.item.answer, MAX_ANSWER_LEN, '?'),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            ownerId: safeUid,
            topicId: ensureValidTopic(op.item.topicId),
            question: clampString(op.item.question, MAX_QUESTION_LEN, '?'),
            answer: clampString(op.item.answer, MAX_ANSWER_LEN, '?'),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserRecords(
  uid: string,
  onRecords: (records: Record<string, PersonalRecord>) => void,
  onError?: (err: Error) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/records`;
  const q = query(collection(db, 'users', safeUid, 'records'), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, PersonalRecord> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          typeof data.scopeId === 'string' &&
          typeof data.boardSize === 'number' &&
          typeof data.bestTimeSeconds === 'number' &&
          typeof data.bestMoves === 'number'
        ) {
          const key = `${data.scopeId}::${data.boardSize}`;
          map[key] = {
            key,
            bestTimeSeconds: data.bestTimeSeconds,
            bestMoves: data.bestMoves,
            achievedAt: new Date().toISOString(),
          };
        }
      });
      onRecords(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function savePersonalRecordToCloud(
  uid: string,
  scopeId: string,
  boardSize: BoardSize,
  bestTimeSeconds: number,
  bestMoves: number
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const safeScope = sanitizeFirestoreId(scopeId, 'all').slice(0, MAX_SCOPE_ID_LEN);
  const safeBoardSize: BoardSize =
    boardSize === 12 || boardSize === 20 || boardSize === 30 ? boardSize : 20;
  const recordId = sanitizeFirestoreId(`${safeScope}_${safeBoardSize}`, 'rec');
  const path = `users/${safeUid}/records/${recordId}`;
  const ref = doc(db, 'users', safeUid, 'records', recordId);

  const clampedTime = clampInt(bestTimeSeconds, 0, 86400);
  const clampedMoves = clampInt(bestMoves, 1, 10000);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        bestTimeSeconds: clampedTime,
        bestMoves: clampedMoves,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: safeUid,
        scopeId: safeScope,
        boardSize: safeBoardSize,
        bestTimeSeconds: clampedTime,
        bestMoves: clampedMoves,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =========================================================================
// Grade 6 Classes (6/1 – 6/9) Cloud Sync
// =========================================================================
export function subscribeUserClasses(
  uid: string,
  onClasses: (classes: ClassRoom[], cloudIds: string[]) => void,
  onError?: (err: Error) => void
): () => void {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/classes`;
  const q = query(collection(db, 'users', safeUid, 'classes'), where('ownerId', '==', safeUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const raw: Partial<ClassRoom>[] = [];
      const ids: string[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        ids.push(docSnap.id);
        raw.push({
          id: docSnap.id as ClassId,
          name: typeof data.name === 'string' ? data.name : undefined,
          shortName: typeof data.shortName === 'string' ? data.shortName : undefined,
          competitionPoints:
            typeof data.competitionPoints === 'number' ? data.competitionPoints : 0,
          wins: typeof data.wins === 'number' ? data.wins : 0,
          gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 0,
          note: typeof data.note === 'string' ? data.note : '',
          students: Array.isArray(data.students) ? data.students : [],
        });
      });

      if (ids.length === 0) {
        onClasses([], []);
      } else {
        onClasses(normalizeClassList(raw), ids);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function upsertClassRoomInCloud(
  uid: string,
  classRoom: ClassRoom
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const payload = serializeClassRoomPayload(classRoom);
  const path = `users/${safeUid}/classes/${payload.classId}`;
  const ref = doc(db, 'users', safeUid, 'classes', payload.classId);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: payload.name,
        shortName: payload.shortName,
        competitionPoints: payload.competitionPoints,
        wins: payload.wins,
        gamesPlayed: payload.gamesPlayed,
        note: payload.note,
        students: payload.students,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: safeUid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAllClassesToCloud(
  uid: string,
  classes: ClassRoom[],
  existingCloudIds: string[]
): Promise<void> {
  const safeUid = sanitizeFirestoreId(uid, 'user');
  const path = `users/${safeUid}/classes`;
  const existingSet = new Set(existingCloudIds);

  try {
    const batch = writeBatch(db);
    for (const c of classes) {
      const payload = serializeClassRoomPayload(c);
      const ref = doc(db, 'users', safeUid, 'classes', payload.classId);
      if (existingSet.has(payload.classId)) {
        batch.update(ref, {
          name: payload.name,
          shortName: payload.shortName,
          competitionPoints: payload.competitionPoints,
          wins: payload.wins,
          gamesPlayed: payload.gamesPlayed,
          note: payload.note,
          students: payload.students,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ownerId: safeUid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
