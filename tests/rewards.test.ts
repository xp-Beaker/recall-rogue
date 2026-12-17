import { describe, expect, it } from 'vitest';
import { createStarterContent } from '../src/data/starterDecks';
import { reviewFlashcard } from '../src/engine/rewards';
import { createDefaultHero } from '../src/storage/persistence';

const now = new Date(2026, 11, 14, 12);
const hero = createDefaultHero('2026-12-14');
const card = createStarterContent('en', now).cards[0]!;
const withDue = (due: Date) => ({ ...card, fsrs: { ...card.fsrs, state: 2 as const, stability: 5, difficulty: 5, due: due.toISOString() } });

describe('flashcard rewards', () => {
  it('are identical before and after the due date, for every grade', () => {
    const cards = [card, withDue(new Date(2026, 11, 1)), withDue(new Date(2026, 11, 30))];
    const results = cards.flatMap((c) =>
      (['again', 'hard', 'good', 'easy'] as const).map((g) => reviewFlashcard(hero, c, g, now)),
    );
    for (const result of results) {
      expect(result.reward).toEqual({ earned: 1, recovered: 0, xp: 5 });
      expect(result.hero).toEqual(results[0]!.hero);
    }
  });

  it('keeps scheduling studied cards after the daily cap', () => {
    const full = { ...hero, dailyShardsEarned: 100 };
    const result = reviewFlashcard(full, card, 'good', now);
    expect(result.reward).toEqual({ earned: 0, recovered: 0, xp: 5 });
    expect(result.card.fsrs.reps).toBe(1);
  });
});

describe('daily shard cap', () => {
  it('is reached after exactly 100 flashcards', () => {
    let current = hero;
    for (let i = 0; i < 99; i += 1) current = reviewFlashcard(current, card, 'good', now).hero;
    expect(current.dailyShardsEarned).toBe(99);
    expect(reviewFlashcard(current, card, 'good', now).hero.dailyShardsEarned).toBe(100);
  });
});
