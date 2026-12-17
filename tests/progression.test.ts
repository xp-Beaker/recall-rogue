import { describe, expect, it } from 'vitest';
import { applyBattleEvents, currentStreak, openChests, recordStudyDay } from '../src/engine/progression';
import { createDefaultStorage, loadStorage, STORAGE_KEY } from '../src/storage/persistence';
import { makeHero } from './helpers';

const day = (d: number) => new Date(2026, 11, d, 12);

describe('study streak', () => {
  it('counts consecutive days once each and restarts at 1 after a gap', () => {
    const first = recordStudyDay(makeHero(), day(14));
    expect(first).toMatchObject({ streakDays: 1, lastStudyDate: '2026-12-14' });
    expect(recordStudyDay(first, day(14))).toBe(first);
    const second = recordStudyDay(first, day(15));
    expect(second.streakDays).toBe(2);
    const later = recordStudyDay(second, day(18));
    expect(later.streakDays).toBe(1);
    // 途切れても資源や進行は変わらない
    expect({ ...later, streakDays: 0, lastStudyDate: null }).toEqual(makeHero());
  });

  it('crosses a month boundary', () => {
    const first = recordStudyDay(makeHero(), new Date(2026, 10, 30, 23));
    expect(recordStudyDay(first, new Date(2026, 11, 1, 1)).streakDays).toBe(2);
  });

  it('shows 0 once a whole day has been skipped', () => {
    const hero = makeHero({ streakDays: 4, lastStudyDate: '2026-12-14' });
    expect(currentStreak(hero, day(14))).toBe(4);
    expect(currentStreak(hero, day(15))).toBe(4);
    expect(currentStreak(hero, day(16))).toBe(0);
  });

  it('is updated by any answer, rewarded or not', () => {
    const data = createDefaultStorage({ now: day(14), language: 'en' });
    for (const rewarded of [true, false]) {
      const next = applyBattleEvents(data, [{ type: 'review', cardId: data.cards[0]!.id, grade: 'good', rewarded }], day(14));
      expect(next.hero.streakDays).toBe(1);
    }
  });
});

describe('chest stack', () => {
  it('stacks chests from events without rolling relics', () => {
    const data = createDefaultStorage({ now: day(14), language: 'en' });
    const next = applyBattleEvents(data, [{ type: 'chest', count: 2 }, { type: 'chest', count: 1 }], day(14));
    expect(next.hero.unopenedChests).toBe(3);
    expect(next.hero.relicLevels).toEqual({});
  });

  it('opens one or all, never more than owned, deterministically for a seed', () => {
    const hero = makeHero({ unopenedChests: 3 });
    const one = openChests(hero, 1, 5);
    expect(one.relicIds).toHaveLength(1);
    expect(one.hero.unopenedChests).toBe(2);
    expect(one.hero.relicLevels[one.relicIds[0]!]).toBe(1);
    const all = openChests(hero, 99, 5);
    expect(all.relicIds).toHaveLength(3);
    expect(all.hero.unopenedChests).toBe(0);
    expect(Object.values(all.hero.relicLevels).reduce((a, b) => a + b, 0)).toBe(3);
    expect(openChests(hero, 99, 5)).toEqual(all);
    expect(openChests(all.hero, 1, 5)).toEqual({ hero: all.hero, relicIds: [] });
  });

  it('fills the new fields when loading an old save', () => {
    const data = createDefaultStorage({ now: day(14), language: 'en' });
    const old: Record<string, unknown> = { ...data.hero };
    delete old.unopenedChests;
    delete old.streakDays;
    delete old.lastStudyDate;
    const store = { getItem: (k: string) => (k === STORAGE_KEY ? JSON.stringify({ ...data, hero: old }) : null), setItem: () => {} };
    expect(loadStorage(store, { now: day(14), language: 'en' }).hero).toMatchObject({
      unopenedChests: 0,
      streakDays: 0,
      lastStudyDate: null,
    });
  });
});
