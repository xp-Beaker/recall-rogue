import { describe, expect, it } from 'vitest';
import { RELICS } from '../src/data/relics';
import { localizeStarterContent } from '../src/data/starterDecks';
import { detectLanguage } from '../src/i18n';
import {
  applyDailyRollover,
  BACKUP_KEY,
  createDefaultHero,
  createDefaultStorage,
  grantShards,
  loadStorage,
  saveStorage,
  STORAGE_KEY,
} from '../src/storage/persistence';

const day = (d: number) => new Date(2026, 11, d, 12);
const hero = createDefaultHero('2026-12-14');

const memoryStore = () => {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
};

describe('daily shards and reserve', () => {
  it('resets the daily count on a new day without adding reserve for consecutive days', () => {
    const next = applyDailyRollover({ ...hero, dailyShardsEarned: 12 }, day(15));
    expect(next.dailyShardsEarned).toBe(0);
    expect(next.reserveShards).toBe(0);
  });

  it('reserves 100% of missed days, capped at 300', () => {
    expect(applyDailyRollover(hero, day(16)).reserveShards).toBe(100);
    expect(applyDailyRollover(hero, day(18)).reserveShards).toBe(300);
    expect(applyDailyRollover(hero, day(30)).reserveShards).toBe(300);
  });

  it('is idempotent and ignores a clock moved backwards', () => {
    const once = applyDailyRollover({ ...hero, dailyShardsEarned: 100 }, day(16));
    expect(applyDailyRollover(once, day(16))).toEqual(once);
    expect(applyDailyRollover(once, day(10))).toEqual(once);
  });

  it('caps earnings at 100 while each study keeps draining the reserve', () => {
    let current = { ...hero, reserveShards: 300 };
    for (let i = 0; i < 60; i += 1) current = grantShards(current, 2, day(14)).hero;
    expect(current.dailyShardsEarned).toBe(100);
    expect(current.reserveShards).toBe(180);
    expect(current.insightShards).toBe(220);
  });

  it('recovers the reserve after the daily cap is reached', () => {
    const capped = { ...hero, dailyShardsEarned: 100, reserveShards: 3 };
    const first = grantShards(capped, 2, day(14));
    expect(first.grant).toEqual({ earned: 0, recovered: 2 });
    const second = grantShards(first.hero, 2, day(14));
    expect(second.grant).toEqual({ earned: 0, recovered: 1 });
    expect(second.hero.reserveShards).toBe(0);
    expect(grantShards(capped, 2, day(14), 2).grant.recovered).toBe(3);
  });
});

describe('storage', () => {
  const options = { now: day(14), language: 'en' as const };

  it('creates starter data with the planned card counts', () => {
    const { decks, cards, schemaVersion } = createDefaultStorage(options);
    expect(schemaVersion).toBe(1);
    const counts = decks.map((d) => {
      const own = cards.filter((c) => c.deckId === d.id);
      return [own.filter((c) => c.cardType === 'flashcard').length, own.filter((c) => c.cardType === 'problem').length];
    });
    expect(counts).toEqual([[12, 4], [10, 4], [12, 0]]);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    for (const c of cards.filter((x) => x.answerMode === 'multiple-choice')) {
      expect(c.choices).toHaveLength(4);
      expect(c.choices).toContain(c.answer);
    }
    expect(RELICS).toHaveLength(12);
  });

  it('round-trips through storage', () => {
    const store = memoryStore();
    const data = createDefaultStorage(options);
    data.hero.gold = 500;
    expect(saveStorage(store, data)).toBe(true);
    expect(loadStorage(store, options).hero.gold).toBe(500);
  });

  it('backs up unreadable data instead of losing it', () => {
    const store = memoryStore();
    store.setItem(STORAGE_KEY, '{broken');
    expect(loadStorage(store, options).hero.gold).toBe(0);
    expect(store.getItem(BACKUP_KEY)).toBe('{broken');
  });

  it('switches starter text while keeping FSRS state', () => {
    const data = createDefaultStorage(options);
    data.cards[0]!.fsrs.reps = 3;
    const japanese = localizeStarterContent(data, 'ja');
    expect(japanese.cards[0]!.prompt).toBe('二分探索の時間計算量は？');
    expect(japanese.cards[0]!.fsrs.reps).toBe(3);
  });

  it('detects the language from URL, saved value, then browser', () => {
    expect(detectLanguage('?lang=ja', 'en', 'en-US')).toBe('ja');
    expect(detectLanguage('', 'en', 'ja-JP')).toBe('en');
    expect(detectLanguage('', undefined, 'ja-JP')).toBe('ja');
    expect(detectLanguage('?lang=fr', undefined, 'fr-FR')).toBe('en');
  });
});
