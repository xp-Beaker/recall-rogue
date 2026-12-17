import { grantShards, toLocalDate } from '../storage/persistence';
import type { BattleEvent } from '../types/battle';
import type { HeroState } from '../types/game';
import type { AppStorage } from '../types/settings';
import { rollRelics } from './chest';
import { reviewFsrs } from './fsrs';
import { getHeroStats } from './heroStats';
import { reviewFlashcard } from './rewards';

export function gainXp(hero: HeroState, amount: number): HeroState {
  let { level, xp, xpToNext, maxHp, atk, def } = hero;
  xp += amount;
  while (xp >= xpToNext) {
    xp -= xpToNext;
    xpToNext = Math.round(xpToNext * 1.2);
    level += 1;
    maxHp += 5;
    atk += 1;
    def += 0.5;
  }
  return { ...hero, level, xp, xpToNext, maxHp, atk, def };
}

function yesterdayOf(now: Date): string {
  return toLocalDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
}

// 1問でも答えた日を数える。途切れても1から数え直すだけで、ペナルティはない
export function recordStudyDay(hero: HeroState, now: Date): HeroState {
  const today = toLocalDate(now);
  if (hero.lastStudyDate === today) return hero;
  const streakDays = hero.lastStudyDate === yesterdayOf(now) ? hero.streakDays + 1 : 1;
  return { ...hero, streakDays, lastStudyDate: today };
}

// 表示用。昨日も今日も答えていなければ連続は途切れているので0
export function currentStreak(hero: HeroState, now: Date): number {
  const alive = hero.lastStudyDate === toLocalDate(now) || hero.lastStudyDate === yesterdayOf(now);
  return alive ? hero.streakDays : 0;
}

// 未開放の宝箱を最大count個開け、当たったレリックをLvに反映する。同じ引数なら同じ結果になる
export function openChests(hero: HeroState, count: number, seed: number): { hero: HeroState; relicIds: string[] } {
  const n = Math.max(0, Math.min(Math.floor(count), hero.unopenedChests));
  if (n === 0) return { hero, relicIds: [] };
  const { relicIds } = rollRelics(getHeroStats(hero), n, seed);
  const relicLevels = { ...hero.relicLevels };
  for (const id of relicIds) relicLevels[id] = (relicLevels[id] ?? 0) + 1;
  return { hero: { ...hero, relicLevels, unopenedChests: hero.unopenedChests - n }, relicIds };
}

function applyEvent(data: AppStorage, event: BattleEvent, now: Date): AppStorage {
  const { hero } = data;
  const withHero = (next: HeroState): AppStorage => ({ ...data, hero: next });
  switch (event.type) {
    case 'review': {
      const card = data.cards.find((c) => c.id === event.cardId);
      if (!card) return data;
      const studied = recordStudyDay(hero, now);
      const replace = (next: typeof card) => data.cards.map((c) => (c.id === next.id ? next : c));
      if (!event.rewarded) {
        return { ...data, cards: replace({ ...card, fsrs: reviewFsrs(card.fsrs, event.grade, now) }), hero: studied };
      }
      const result = reviewFlashcard(studied, card, event.grade, now, getHeroStats(hero).reserveMultiplier);
      return { ...data, cards: replace(result.card), hero: gainXp(result.hero, result.reward.xp) };
    }
    case 'gold':
      return withHero({ ...hero, gold: hero.gold + event.amount });
    case 'xp':
      return withHero(gainXp(hero, event.amount));
    case 'shards':
      return withHero(grantShards(hero, event.amount, now, getHeroStats(hero).reserveMultiplier).hero);
    case 'chest':
      return withHero({ ...hero, unopenedChests: hero.unopenedChests + event.count });
    case 'stageCleared': {
      const key = event.mode === 'rush' ? 'maxUnlockedRushStage' : 'maxUnlockedSiegeStage';
      return withHero({
        ...hero,
        [key]: Math.max(hero[key], event.stage + 1),
        siegeClears: hero.siegeClears + (event.mode === 'siege' ? 1 : 0),
      });
    }
    case 'runEnded':
      return withHero({ ...hero, runsCompleted: hero.runsCompleted + 1 });
  }
}

export function applyBattleEvents(data: AppStorage, events: readonly BattleEvent[], now: Date): AppStorage {
  return events.reduce((current, event) => applyEvent(current, event, now), data);
}
