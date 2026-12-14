import { describe, expect, it } from 'vitest';
import { createStarterContent } from '../src/data/starterDecks';
import {
  createFsrsData,
  getCardPriority,
  reviewFsrs,
  sortByPriority,
  summarizeRetention,
} from '../src/engine/fsrs';
import type { StudyCard } from '../src/types/card';

const now = new Date('2026-12-14T03:00:00Z');
const base = createStarterContent('en', now).cards[0]!;
const make = (id: string, state: StudyCard['fsrs']['state'], due: string): StudyCard => ({
  ...base,
  id,
  fsrs: { ...base.fsrs, state, due, stability: 4 },
});

describe('FSRS', () => {
  it('updates the schedule on review and survives a JSON round trip', () => {
    const first = reviewFsrs(createFsrsData(now), 'good', now);
    expect(first.reps).toBe(1);
    expect(first.state).not.toBe(0);
    expect(Date.parse(first.due)).toBeGreaterThan(now.getTime());

    const later = new Date('2026-12-17T03:00:00Z');
    const second = reviewFsrs(JSON.parse(JSON.stringify(first)), 'good', later);
    expect(second.reps).toBe(2);
    expect(second.elapsed_days).toBe(3);
    expect(second.state).toBe(2);
  });

  it('gives later due dates to better grades', () => {
    const data = createFsrsData(now);
    const due = (['again', 'hard', 'good', 'easy'] as const).map((g) =>
      Date.parse(reviewFsrs(data, g, now).due),
    );
    expect(due).toEqual([...due].sort((a, b) => a - b));
    expect(due[3]).toBeGreaterThan(due[0]!);
  });

  const cards = [
    make('practice', 2, '2026-12-20T00:00:00Z'),
    make('new', 0, now.toISOString()),
    make('due-late', 2, '2026-12-13T00:00:00Z'),
    make('due-early', 1, '2026-12-10T00:00:00Z'),
  ];

  it('orders due, then new, then practice', () => {
    expect(sortByPriority(cards, now).map((c) => c.id)).toEqual(['due-early', 'due-late', 'new', 'practice']);
    expect(getCardPriority(cards[0]!, now)).toBe('practice');
  });

  it('summarizes retention', () => {
    expect(summarizeRetention(cards, now)).toEqual({
      total: 4,
      newCount: 1,
      learningCount: 1,
      reviewCount: 2,
      dueCount: 2,
      averageStability: 4,
      dueWithinWeek: 1,
    });
  });
});
