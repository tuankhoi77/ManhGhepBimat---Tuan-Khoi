import { GameCard, QuestionItem, TopicId, TopicMeta } from '../types';

export const TOPICS: TopicMeta[] = [
  {
    id: 'hinh-hoc',
    name: 'Hình học: Tâm đối xứng, Chu vi & Diện tích',
    shortName: 'Hình học',
    description:
      'Tâm đối xứng, trục đối xứng các hình phẳng và công thức tính chu vi, diện tích.',
    defaultCount: 20,
  },
  {
    id: 'so-nguyen',
    name: 'Tập hợp Số nguyên (ℤ)',
    shortName: 'Số nguyên (ℤ)',
    description:
      'Ký hiệu tập hợp (∈, ∉, ⊂), số đối, khoảng cách đến gốc 0, dấu ngoặc và 4 phép tính.',
    defaultCount: 20,
  },
  {
    id: 'ucln-bcnn',
    name: 'ƯCLN và BCNN',
    shortName: 'ƯCLN & BCNN',
    description:
      'Tìm ƯCLN, BCNN của 2 hay nhiều số, hai số nguyên tố cùng nhau và bài toán chia đều.',
    defaultCount: 20,
  },
  {
    id: 'phan-so',
    name: 'Chuyên đề Phân số',
    shortName: 'Phân số',
    description:
      'Rút gọn, quy đồng mẫu số, cộng/trừ/nhân/chia phân số, hỗn số và số nghịch đảo.',
    defaultCount: 20,
  },
  {
    id: 'tim-x',
    name: 'Tìm x nâng cao (Phần khó)',
    shortName: 'Tìm x khó',
    description:
      'Tìm x chứa lũy thừa, phương trình phân số và tìm số nguyên x thỏa mãn điều kiện chia hết.',
    defaultCount: 20,
  },
];

export const TOPIC_MAP: Record<TopicId, TopicMeta> = TOPICS.reduce(
  (acc, topic) => {
    acc[topic.id] = topic;
    return acc;
  },
  {} as Record<TopicId, TopicMeta>
);

export const VALID_TOPIC_IDS = new Set<TopicId>(TOPICS.map((t) => t.id));

export const DEFAULT_QUESTIONS: QuestionItem[] = [
  // =========================================================================
  // CHUYÊN ĐỀ 2: HÌNH HỌC — TÂM ĐỐI XỨNG, CHU VI & DIỆN TÍCH (20 cặp duy nhất)
  // =========================================================================
  {
    id: 'hh-01',
    topicId: 'hinh-hoc',
    question: 'Hình thang cân có tâm đối xứng không?',
    answer: 'Không có tâm ĐX',
  },
  {
    id: 'hh-02',
    topicId: 'hinh-hoc',
    question: 'Tâm đối xứng của hình bình hành',
    answer: 'Giao 2 đường chéo',
  },
  {
    id: 'hh-03',
    topicId: 'hinh-hoc',
    question: 'Tâm đối xứng của đường tròn',
    answer: 'Tâm đường tròn',
  },
  {
    id: 'hh-04',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của hình vuông',
    answer: '4 trục ĐX',
  },
  {
    id: 'hh-05',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của hình chữ nhật',
    answer: '2 trục ĐX',
  },
  {
    id: 'hh-06',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của lục giác đều',
    answer: '6 trục ĐX',
  },
  {
    id: 'hh-07',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của tam giác đều',
    answer: '3 trục ĐX',
  },
  {
    id: 'hh-08',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của hình thang cân',
    answer: '1 trục ĐX',
  },
  {
    id: 'hh-09',
    topicId: 'hinh-hoc',
    question: 'Số trục đối xứng của hình bình hành',
    answer: '0 trục ĐX',
  },
  {
    id: 'hh-10',
    topicId: 'hinh-hoc',
    question: 'Có trục ĐX nhưng không có tâm ĐX',
    answer: 'Tam giác đều',
  },
  {
    id: 'hh-11',
    topicId: 'hinh-hoc',
    question: 'Chu vi hình thoi cạnh a',
    answer: 'C = 4a',
  },
  {
    id: 'hh-12',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình thoi (2 đường chéo m, n)',
    answer: 'S = (m × n) / 2',
  },
  {
    id: 'hh-13',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình bình hành (đáy a, cao h)',
    answer: 'S = a × h',
  },
  {
    id: 'hh-14',
    topicId: 'hinh-hoc',
    question: 'Chu vi hình bình hành (cạnh a, b)',
    answer: 'C = 2(a + b)',
  },
  {
    id: 'hh-15',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình thang cân (đáy a, b, cao h)',
    answer: 'S = (a + b) × h / 2',
  },
  {
    id: 'hh-16',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình vuông cạnh 7 cm',
    answer: '49 cm²',
  },
  {
    id: 'hh-17',
    topicId: 'hinh-hoc',
    question: 'Chu vi HCN dài 8 cm, rộng 5 cm',
    answer: '26 cm',
  },
  {
    id: 'hh-18',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình thoi chéo 6 cm và 8 cm',
    answer: '24 cm²',
  },
  {
    id: 'hh-19',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình bình hành đáy 9 cm, cao 4 cm',
    answer: '36 cm²',
  },
  {
    id: 'hh-20',
    topicId: 'hinh-hoc',
    question: 'Diện tích hình thang đáy 6, 10 cm, cao 5 cm',
    answer: '40 cm²',
  },

  // =========================================================================
  // CHUYÊN ĐỀ 3: TẬP HỢP SỐ NGUYÊN (ℤ) (20 cặp duy nhất)
  // =========================================================================
  { id: 'sn-01', topicId: 'so-nguyen', question: 'Quan hệ giữa -5 và tập ℕ', answer: '-5 ∉ ℕ' },
  { id: 'sn-02', topicId: 'so-nguyen', question: 'Quan hệ giữa -7 và tập ℤ', answer: '-7 ∈ ℤ' },
  { id: 'sn-03', topicId: 'so-nguyen', question: 'Quan hệ giữa tập ℕ và tập ℤ', answer: 'ℕ ⊂ ℤ' },
  { id: 'sn-04', topicId: 'so-nguyen', question: 'Số đối của -13', answer: '13' },
  { id: 'sn-05', topicId: 'so-nguyen', question: 'Số đối của 19', answer: '-19' },
  {
    id: 'sn-06',
    topicId: 'so-nguyen',
    question: 'Khoảng cách từ điểm -11 đến gốc 0',
    answer: '11 đơn vị',
  },
  {
    id: 'sn-07',
    topicId: 'so-nguyen',
    question: 'Khoảng cách từ điểm 7 đến gốc 0',
    answer: '7 đơn vị',
  },
  { id: 'sn-08', topicId: 'so-nguyen', question: '(-8) + 8', answer: '0' },
  { id: 'sn-09', topicId: 'so-nguyen', question: '(-9) + 10', answer: '1' },
  { id: 'sn-10', topicId: 'so-nguyen', question: '(-5) + 8', answer: '3' },
  { id: 'sn-11', topicId: 'so-nguyen', question: '(-24) : (-4)', answer: '6' },
  { id: 'sn-12', topicId: 'so-nguyen', question: '4 - (-4)', answer: '8' },
  { id: 'sn-13', topicId: 'so-nguyen', question: '(-4) × (-3)', answer: '12' },
  { id: 'sn-14', topicId: 'so-nguyen', question: '(-3) × (-5)', answer: '15' },
  { id: 'sn-15', topicId: 'so-nguyen', question: '10 - (12 - 1)', answer: '-1' },
  { id: 'sn-16', topicId: 'so-nguyen', question: '-(8 - 5)', answer: '-3' },
  { id: 'sn-17', topicId: 'so-nguyen', question: '(-12) + 7', answer: '-5' },
  { id: 'sn-18', topicId: 'so-nguyen', question: '(-18) : 3', answer: '-6' },
  { id: 'sn-19', topicId: 'so-nguyen', question: '(-15) - (-5)', answer: '-10' },
  { id: 'sn-20', topicId: 'so-nguyen', question: '-(15 + 9)', answer: '-24' },

  // =========================================================================
  // CHUYÊN ĐỀ 4: ƯCLN VÀ BCNN (20 cặp duy nhất)
  // =========================================================================
  { id: 'ub-01', topicId: 'ucln-bcnn', question: 'ƯCLN(9, 14)', answer: '1' },
  { id: 'ub-02', topicId: 'ucln-bcnn', question: 'ƯCLN(14, 20)', answer: '2' },
  { id: 'ub-03', topicId: 'ucln-bcnn', question: 'ƯCLN(9, 15, 21)', answer: '3' },
  { id: 'ub-04', topicId: 'ucln-bcnn', question: 'ƯCLN(12, 20, 28)', answer: '4' },
  { id: 'ub-05', topicId: 'ucln-bcnn', question: 'ƯCLN(15, 25, 35)', answer: '5' },
  { id: 'ub-06', topicId: 'ucln-bcnn', question: 'ƯCLN(12, 18)', answer: '6' },
  { id: 'ub-07', topicId: 'ucln-bcnn', question: 'ƯCLN(14, 21, 35)', answer: '7' },
  { id: 'ub-08', topicId: 'ucln-bcnn', question: 'ƯCLN(16, 24, 40)', answer: '8' },
  { id: 'ub-09', topicId: 'ucln-bcnn', question: 'ƯCLN(18, 27)', answer: '9' },
  {
    id: 'ub-10',
    topicId: 'ucln-bcnn',
    question: 'Chia đều 20 bút, 30 vở (tối đa)',
    answer: '10 phần',
  },
  {
    id: 'ub-11',
    topicId: 'ucln-bcnn',
    question: 'Chia đều 28 cam, 42 táo (tối đa)',
    answer: '14 đĩa',
  },
  { id: 'ub-12', topicId: 'ucln-bcnn', question: 'BCNN(4, 6)', answer: '12' },
  { id: 'ub-13', topicId: 'ucln-bcnn', question: 'BCNN(3, 5)', answer: '15' },
  { id: 'ub-14', topicId: 'ucln-bcnn', question: 'BCNN(6, 9)', answer: '18' },
  { id: 'ub-15', topicId: 'ucln-bcnn', question: 'BCNN(4, 5, 10)', answer: '20' },
  { id: 'ub-16', topicId: 'ucln-bcnn', question: 'BCNN(8, 12)', answer: '24' },
  { id: 'ub-17', topicId: 'ucln-bcnn', question: 'BCNN(6, 10, 15)', answer: '30' },
  { id: 'ub-18', topicId: 'ucln-bcnn', question: 'BCNN(9, 12)', answer: '36' },
  { id: 'ub-19', topicId: 'ucln-bcnn', question: 'BCNN(12, 15)', answer: '60' },
  {
    id: 'ub-20',
    topicId: 'ucln-bcnn',
    question: 'Cặp số nguyên tố cùng nhau',
    answer: '5 và 12',
  },

  // =========================================================================
  // CHUYÊN ĐỀ 5: PHÂN SỐ (20 cặp duy nhất)
  // =========================================================================
  { id: 'ps-01', topicId: 'phan-so', question: 'Rút gọn 12/18', answer: '2/3' },
  { id: 'ps-02', topicId: 'phan-so', question: 'Rút gọn 15/20', answer: '3/4' },
  { id: 'ps-03', topicId: 'phan-so', question: 'Rút gọn 14/35', answer: '2/5' },
  { id: 'ps-04', topicId: 'phan-so', question: 'Rút gọn 15/25', answer: '3/5' },
  {
    id: 'ps-05',
    topicId: 'phan-so',
    question: 'Mẫu chung nhỏ nhất của 1/6 và 1/8',
    answer: 'MSC = 24',
  },
  {
    id: 'ps-06',
    topicId: 'phan-so',
    question: 'Mẫu chung nhỏ nhất của 1/4 và 1/9',
    answer: 'MSC = 36',
  },
  { id: 'ps-07', topicId: 'phan-so', question: '1/2 + 1/3', answer: '5/6' },
  { id: 'ps-08', topicId: 'phan-so', question: '1/3 + 1/4', answer: '7/12' },
  { id: 'ps-09', topicId: 'phan-so', question: '3/4 - 1/2', answer: '1/4' },
  { id: 'ps-10', topicId: 'phan-so', question: '5/6 - 1/3', answer: '1/2' },
  { id: 'ps-11', topicId: 'phan-so', question: '2/3 × 3/7', answer: '2/7' },
  { id: 'ps-12', topicId: 'phan-so', question: '3/4 × 4/9', answer: '1/3' },
  { id: 'ps-13', topicId: 'phan-so', question: '4/5 : 2/3', answer: '6/5' },
  { id: 'ps-14', topicId: 'phan-so', question: '5/6 : 5/7', answer: '7/6' },
  { id: 'ps-15', topicId: 'phan-so', question: 'Hỗn số 1⅔', answer: '5/3' },
  { id: 'ps-16', topicId: 'phan-so', question: 'Hỗn số 2¼', answer: '9/4' },
  { id: 'ps-17', topicId: 'phan-so', question: 'Hỗn số 3½', answer: '7/2' },
  { id: 'ps-18', topicId: 'phan-so', question: 'Số nghịch đảo của 4/7', answer: '7/4' },
  { id: 'ps-19', topicId: 'phan-so', question: 'Số nghịch đảo của -3/5', answer: '-5/3' },
  { id: 'ps-20', topicId: 'phan-so', question: 'Số nghịch đảo của -8', answer: '-1/8' },

  // =========================================================================
  // CHUYÊN ĐỀ 6: TÌM X NÂNG CAO — PHẦN KHÓ (20 cặp duy nhất)
  // =========================================================================
  { id: 'tx-01', topicId: 'tim-x', question: '2ˣ = 32', answer: 'x = 5' },
  { id: 'tx-02', topicId: 'tim-x', question: '3ˣ = 81', answer: 'x = 4' },
  { id: 'tx-03', topicId: 'tim-x', question: '5ˣ = 125', answer: 'x = 3' },
  { id: 'tx-04', topicId: 'tim-x', question: '2ˣ = 64', answer: 'x = 6' },
  { id: 'tx-05', topicId: 'tim-x', question: '2ˣ⁻¹ = 64', answer: 'x = 7' },
  { id: 'tx-06', topicId: 'tim-x', question: '3ˣ = 1', answer: 'x = 0' },
  { id: 'tx-07', topicId: 'tim-x', question: '(x - 1)² = 9', answer: 'x ∈ {4; -2}' },
  { id: 'tx-08', topicId: 'tim-x', question: '(x + 2)² = 16', answer: 'x ∈ {2; -6}' },
  { id: 'tx-09', topicId: 'tim-x', question: '(2x - 1)³ = 27', answer: 'x = 2' },
  { id: 'tx-10', topicId: 'tim-x', question: '(x - 11)³ = -27', answer: 'x = 8' },
  { id: 'tx-11', topicId: 'tim-x', question: '(3/4)x - 1/2 = 1/4', answer: 'x = 1' },
  { id: 'tx-12', topicId: 'tim-x', question: '(2/3)x + 1/6 = 1/2', answer: 'x = 1/2' },
  { id: 'tx-13', topicId: 'tim-x', question: '(1/2)x - 1/4 = 1/2', answer: 'x = 3/2' },
  { id: 'tx-14', topicId: 'tim-x', question: 'x : 3/5 = 5/9', answer: 'x = 1/3' },
  { id: 'tx-15', topicId: 'tim-x', question: '2/5 - x = 1/10', answer: 'x = 3/10' },
  { id: 'tx-16', topicId: 'tim-x', question: '(3/5)x = -6/5', answer: 'x = -2' },
  { id: 'tx-17', topicId: 'tim-x', question: '2x + 7 = -3', answer: 'x = -5' },
  { id: 'tx-18', topicId: 'tim-x', question: 'x ⋮ 12, x ⋮ 15 (0<x<100)', answer: 'x = 60' },
  { id: 'tx-19', topicId: 'tim-x', question: '36 ⋮ x, 54 ⋮ x (x lớn nhất)', answer: 'x = 18' },
  { id: 'tx-20', topicId: 'tim-x', question: '(x+1) ∈ Ư(5), x âm nhỏ nhất', answer: 'x = -6' },
];

/**
 * Normalize strings for strict answer/question uniqueness comparison.
 */
export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Unbiased Fisher-Yates shuffle returning a new array.
 */
export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Check if a candidate answer already exists within the same topic.
 */
export function findDuplicateAnswerInTopic(
  questions: QuestionItem[],
  topicId: TopicId,
  candidateAnswer: string,
  excludeId?: string
): QuestionItem | undefined {
  const norm = normalizeText(candidateAnswer);
  if (!norm) return undefined;
  return questions.find(
    (q) =>
      q.topicId === topicId &&
      q.id !== excludeId &&
      normalizeText(q.answer) === norm
  );
}

/**
 * Find any duplicate answers within a set of selected questions (even across topics).
 */
export function findAnswerConflicts(questions: QuestionItem[]): Set<string> {
  const answerMap = new Map<string, string[]>();
  for (const q of questions) {
    const norm = normalizeText(q.answer);
    const list = answerMap.get(norm) ?? [];
    list.push(q.id);
    answerMap.set(norm, list);
  }
  const conflicts = new Set<string>();
  for (const ids of answerMap.values()) {
    if (ids.length > 1) {
      ids.forEach((id) => conflicts.add(id));
    }
  }
  return conflicts;
}

/**
 * Deduplicate candidate questions by normalized answer & question,
 * draw `pairCount` questions via Fisher-Yates (guaranteeing 100% unique answers on the board),
 * create Question + Answer card pairs, and shuffle final positions via Fisher-Yates.
 */
export function buildUniqueGameBoard(
  pool: QuestionItem[],
  pairCount: number
): { cards: GameCard[]; activeQuestions: QuestionItem[]; skippedDuplicates: number } {
  const shuffledPool = fisherYatesShuffle(pool);
  const seenAnswers = new Set<string>();
  const seenQuestions = new Set<string>();
  const uniqueChosen: QuestionItem[] = [];
  let skippedDuplicates = 0;

  for (const item of shuffledPool) {
    if (uniqueChosen.length >= pairCount) break;
    const ansNorm = normalizeText(item.answer);
    const qNorm = normalizeText(item.question);
    if (!ansNorm || !qNorm) continue;
    if (seenAnswers.has(ansNorm) || seenQuestions.has(qNorm)) {
      skippedDuplicates += 1;
      continue;
    }
    seenAnswers.add(ansNorm);
    seenQuestions.add(qNorm);
    uniqueChosen.push(item);
  }

  const rawCards: Omit<GameCard, 'slotNumber'>[] = [];
  const salt = Math.random().toString(36).slice(2, 6);

  for (const q of uniqueChosen) {
    rawCards.push({
      uid: `${q.id}-q-${salt}`,
      questionId: q.id,
      kind: 'question',
      content: q.question.trim(),
      isFlipped: false,
      isSelected: false,
      hintTurnsLeft: 0,
      isMatching: false,
      isMatched: false,
      isMismatched: false,
      mismatchKey: 0,
    });
    rawCards.push({
      uid: `${q.id}-a-${salt}`,
      questionId: q.id,
      kind: 'answer',
      content: q.answer.trim(),
      isFlipped: false,
      isSelected: false,
      hintTurnsLeft: 0,
      isMatching: false,
      isMatched: false,
      isMismatched: false,
      mismatchKey: 0,
    });
  }

  const cards = fisherYatesShuffle(rawCards).map((card, index) => ({
    ...card,
    slotNumber: index + 1,
  }));

  return {
    cards,
    activeQuestions: uniqueChosen,
    skippedDuplicates,
  };
}

/**
 * Parse and validate imported JSON question bank array.
 */
export function parseImportedBankJson(
  rawJson: string
): { questions?: QuestionItem[]; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    const items = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { questions?: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null;

    if (!items || items.length === 0) {
      return {
        error: 'Tệp JSON cần là mảng câu hỏi hoặc chứa trường "questions" hợp lệ.',
      };
    }

    const seenPerTopic = new Map<string, Set<string>>();
    const imported: QuestionItem[] = [];

    for (let i = 0; i < items.length; i++) {
      const rec = items[i] as Record<string, unknown>;
      const question = typeof rec?.question === 'string' ? rec.question.trim() : '';
      const answer = typeof rec?.answer === 'string' ? rec.answer.trim() : '';
      const rawTopic = typeof rec?.topicId === 'string' ? rec.topicId : 'hinh-hoc';
      const topicId: TopicId = VALID_TOPIC_IDS.has(rawTopic as TopicId)
        ? (rawTopic as TopicId)
        : 'hinh-hoc';

      if (!question || !answer) continue;

      const ansNorm = normalizeText(answer);
      const topicAnswers = seenPerTopic.get(topicId) ?? new Set<string>();
      if (topicAnswers.has(ansNorm)) {
        return {
          error: `Phát hiện đáp án trùng "${answer}" trong chuyên đề "${TOPIC_MAP[topicId].name}". Vui lòng sửa trước khi nhập.`,
        };
      }
      topicAnswers.add(ansNorm);
      seenPerTopic.set(topicId, topicAnswers);

      imported.push({
        id:
          typeof rec?.id === 'string' && rec.id.trim()
            ? rec.id.trim()
            : `imp-${Date.now()}-${i}`,
        topicId,
        question,
        answer,
      });
    }

    if (imported.length < 6) {
      return { error: 'Ngân hàng nhập vào cần tối thiểu 6 cặp câu hỏi - đáp án hợp lệ.' };
    }

    return { questions: imported };
  } catch {
    return { error: 'Định dạng JSON không hợp lệ. Vui lòng kiểm tra lại cấu trúc tệp.' };
  }
}
