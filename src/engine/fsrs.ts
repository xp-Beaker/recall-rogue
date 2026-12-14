import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type { FSRSData, ReviewGrade, StudyCard } from '../types/card';

// このモジュールは復習間隔と出題順だけを扱う。戦闘報酬はrewards.tsが評価や期限と無関係に決める
const scheduler = fsrs({ enable_fuzz: false });
const DAY_MS = 86_400_000;

const GRADES: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export type CardPriority = 'due' | 'new' | 'practice';

function toData(card: Card, elapsedDays: number): FSRSData {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: elapsedDays,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.toISOString(),
  };
}

function toCard(data: FSRSData): Card {
  return {
    due: new Date(data.due),
    stability: data.stability,
    difficulty: data.difficulty,
    scheduled_days: data.scheduled_days,
    learning_steps: data.learning_steps,
    reps: data.reps,
    lapses: data.lapses,
    state: data.state,
    last_review: data.last_review ? new Date(data.last_review) : undefined,
  };
}

export function createFsrsData(now: Date): FSRSData {
  return toData(createEmptyCard(now), 0);
}

export function reviewFsrs(data: FSRSData, grade: ReviewGrade, now: Date): FSRSData {
  const elapsed = data.last_review
    ? Math.max(0, Math.floor((now.getTime() - Date.parse(data.last_review)) / DAY_MS))
    : 0;
  return toData(scheduler.next(toCard(data), now, GRADES[grade]).card, elapsed);
}

export function getCardPriority(card: StudyCard, now: Date): CardPriority {
  if (card.fsrs.state === 0) return 'new';
  return Date.parse(card.fsrs.due) <= now.getTime() ? 'due' : 'practice';
}

// 期限切れ→新規→先取り練習の順。同じ区分内は期限の早い順
export function sortByPriority(cards: readonly StudyCard[], now: Date): StudyCard[] {
  const rank: Record<CardPriority, number> = { due: 0, new: 1, practice: 2 };
  return [...cards].sort(
    (a, b) =>
      rank[getCardPriority(a, now)] - rank[getCardPriority(b, now)] ||
      Date.parse(a.fsrs.due) - Date.parse(b.fsrs.due),
  );
}

export interface RetentionSummary {
  total: number;
  newCount: number;
  learningCount: number; // Relearningを含む
  reviewCount: number;
  dueCount: number; // 新規は含まない
  averageStability: number; // 復習済みカードの平均（日）
  dueWithinWeek: number; // 今より後、7日以内
}

export function summarizeRetention(cards: readonly StudyCard[], now: Date): RetentionSummary {
  const studied = cards.filter((c) => c.fsrs.state !== 0);
  const weekLater = now.getTime() + 7 * DAY_MS;
  return {
    total: cards.length,
    newCount: cards.length - studied.length,
    learningCount: studied.filter((c) => c.fsrs.state !== 2).length,
    reviewCount: studied.filter((c) => c.fsrs.state === 2).length,
    dueCount: studied.filter((c) => getCardPriority(c, now) === 'due').length,
    averageStability: studied.length
      ? studied.reduce((sum, c) => sum + c.fsrs.stability, 0) / studied.length
      : 0,
    dueWithinWeek: studied.filter((c) => {
      const due = Date.parse(c.fsrs.due);
      return due > now.getTime() && due <= weekLater;
    }).length,
  };
}
