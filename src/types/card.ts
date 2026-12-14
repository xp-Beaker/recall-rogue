import type { Language } from './settings';

export type CardType = 'flashcard' | 'problem';
export type AnswerMode = 'self-grade' | 'multiple-choice' | 'short-answer';
export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

export interface FSRSData {
  due: string; // ISO文字列（ts-fsrsのCard.due）
  stability: number;
  difficulty: number;
  elapsed_days: number; // 前回復習からの日数（ts-fsrs 6のCardには無いので自前で計算）
  scheduled_days: number;
  learning_steps: number; // ts-fsrsの学習ステップ位置（欠けると学習段階が巻き戻る）
  reps: number;
  lapses: number;
  state: 0 | 1 | 2 | 3; // New | Learning | Review | Relearning
  last_review?: string;
}

export interface StudyCard {
  id: string;
  deckId: string;
  cardType: CardType;
  answerMode: AnswerMode;
  prompt: string;
  answer: string;
  choices?: string[]; // multiple-choice用（4択）
  hint?: string;
  explanation?: string;
  difficultyTier: 1 | 2 | 3; // Deep Siegeの敵強度に対応
  tags: string[];
  fsrs: FSRSData;
  createdAt: string;
}

export interface Deck {
  id: string;
  title: string;
  description: string;
  language: Language | 'bilingual';
  isStarter?: boolean;
  createdAt: string;
}
