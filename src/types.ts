export type ThemeId = 'chalkboard' | 'ocean' | 'cosmos' | 'library' | 'aurora';

export type BoardSize = 12 | 20 | 30;

export type GameMode = 'solo' | 'teams';

export type TeamId = 'A' | 'B';

export type CardKind = 'question' | 'answer';

export type AppView = 'lobby' | 'playing';

export type ClassId =
  | '6-1'
  | '6-2'
  | '6-3'
  | '6-4'
  | '6-5'
  | '6-6'
  | '6-7'
  | '6-8'
  | '6-9';

export interface StudentItem {
  id: string;
  name: string;
  bonusPoints: number;
  matchesWon: number;
}

export interface ClassRoom {
  id: ClassId;
  name: string;
  shortName: string;
  competitionPoints: number;
  wins: number;
  gamesPlayed: number;
  note: string;
  students: StudentItem[];
}

export interface MatchPlayerStat {
  studentId: string;
  classId: ClassId;
  classShortName: string;
  name: string;
  score: number;
  attempts: number;
  streak: number;
  bestStreak: number;
}

export type TopicId =
  | 'hinh-hoc'
  | 'so-nguyen'
  | 'ucln-bcnn'
  | 'phan-so'
  | 'tim-x';

export type TopicFilterId = 'all' | TopicId;

export interface TopicMeta {
  id: TopicId;
  name: string;
  shortName: string;
  description: string;
  defaultCount: number;
}

export interface QuestionItem {
  id: string;
  topicId: TopicId;
  question: string;
  answer: string;
}

export interface GameCard {
  uid: string;
  questionId: string;
  kind: CardKind;
  content: string;
  slotNumber: number;
  isFlipped: boolean;
  isSelected: boolean;
  /** Turns remaining before temporary hint expires and flips back face-down (0 = inactive) */
  hintTurnsLeft: number;
  isMatching: boolean;
  isMatched: boolean;
  isMismatched: boolean;
  mismatchKey: number;
  matchedBy?: TeamId | 'solo';
}

export interface PersonalRecord {
  key: string;
  bestTimeSeconds: number;
  bestMoves: number;
  achievedAt: string;
}

export interface TeamStats {
  classId: ClassId;
  name: string;
  shortName: string;
  score: number;
  attempts: number;
  streak: number;
  bestStreak: number;
}

export interface BoardSizeConfig {
  cards: BoardSize;
  pairs: number;
  label: string;
  gridNote: string;
}

export const BOARD_SIZE_CONFIGS: Record<BoardSize, BoardSizeConfig> = {
  12: {
    cards: 12,
    pairs: 6,
    label: '12 mảnh',
    gridNote: '6 cặp · 4×3',
  },
  20: {
    cards: 20,
    pairs: 10,
    label: '20 mảnh',
    gridNote: '10 cặp · 5×4',
  },
  30: {
    cards: 30,
    pairs: 15,
    label: '30 mảnh',
    gridNote: '15 cặp · 6×5',
  },
};
