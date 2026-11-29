import { createDefaultClasses, normalizeClassList } from '../data/classes';
import { DEFAULT_QUESTIONS } from '../data/questionBank';
import { BoardSize, ClassRoom, PersonalRecord, QuestionItem, ThemeId } from '../types';

const QUESTION_BANK_KEY = 'mathflip_pro6_bank_v2';
const THEME_KEY = 'mathflip_pro6_theme_v2';
const RECORDS_KEY = 'mathflip_pro6_records_v2';
const MUTE_KEY = 'mathflip_pro6_muted_v2';
const CLASSES_KEY = 'mathflip_pro6_classes_v1';

const VALID_THEMES = new Set<ThemeId>(['chalkboard', 'ocean', 'cosmos', 'library', 'aurora']);

export function loadQuestionBank(): QuestionItem[] {
  try {
    const raw = localStorage.getItem(QUESTION_BANK_KEY);
    if (!raw) return [...DEFAULT_QUESTIONS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [...DEFAULT_QUESTIONS];
    }
    const valid = parsed.filter(
      (item): item is QuestionItem =>
        item &&
        typeof item.id === 'string' &&
        typeof item.topicId === 'string' &&
        typeof item.question === 'string' &&
        typeof item.answer === 'string' &&
        item.question.trim().length > 0 &&
        item.answer.trim().length > 0
    );
    return valid.length >= 6 ? valid : [...DEFAULT_QUESTIONS];
  } catch {
    return [...DEFAULT_QUESTIONS];
  }
}

export function saveQuestionBank(questions: QuestionItem[]): void {
  try {
    localStorage.setItem(QUESTION_BANK_KEY, JSON.stringify(questions));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetQuestionBankStorage(): QuestionItem[] {
  try {
    localStorage.removeItem(QUESTION_BANK_KEY);
  } catch {
    // Ignore
  }
  return [...DEFAULT_QUESTIONS];
}

export function loadClasses(): ClassRoom[] {
  try {
    const raw = localStorage.getItem(CLASSES_KEY);
    if (!raw) return createDefaultClasses();
    const parsed = JSON.parse(raw);
    return normalizeClassList(parsed);
  } catch {
    return createDefaultClasses();
  }
}

export function saveClasses(classes: ClassRoom[]): void {
  try {
    localStorage.setItem(CLASSES_KEY, JSON.stringify(classes));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetClassesStorage(): ClassRoom[] {
  try {
    localStorage.removeItem(CLASSES_KEY);
  } catch {
    // Ignore
  }
  return createDefaultClasses();
}

export function loadThemePreference(): ThemeId {
  try {
    const raw = localStorage.getItem(THEME_KEY) as ThemeId | null;
    if (raw && VALID_THEMES.has(raw)) {
      return raw;
    }
    return 'chalkboard';
  } catch {
    return 'chalkboard';
  }
}

export function saveThemePreference(theme: ThemeId): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

export function loadRecords(): Record<string, PersonalRecord> {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PersonalRecord>) : {};
  } catch {
    return {};
  }
}

export function getRecordKey(scopeId: string, boardSize: BoardSize): string {
  return `${scopeId}::${boardSize}`;
}

export function savePersonalRecordIfBest(
  scopeId: string,
  boardSize: BoardSize,
  timeSeconds: number,
  moves: number
): { isNewRecord: boolean; record: PersonalRecord; allRecords: Record<string, PersonalRecord> } {
  const records = loadRecords();
  const key = getRecordKey(scopeId, boardSize);
  const existing = records[key];

  const isBetter =
    !existing ||
    moves < existing.bestMoves ||
    (moves === existing.bestMoves && timeSeconds < existing.bestTimeSeconds);

  const nextRecord: PersonalRecord = isBetter
    ? {
        key,
        bestTimeSeconds: timeSeconds,
        bestMoves: moves,
        achievedAt: new Date().toISOString(),
      }
    : existing;

  if (isBetter) {
    records[key] = nextRecord;
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    } catch {
      // Ignore
    }
  }

  return {
    isNewRecord: isBetter,
    record: nextRecord,
    allRecords: records,
  };
}

export function loadMutedPreference(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
