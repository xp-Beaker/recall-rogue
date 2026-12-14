import { grantShards } from '../storage/persistence';
import type { BattleEvent } from '../types/battle';
import type { HeroState } from '../types/game';
import type { AppStorage } from '../types/settings';
import { reviewFsrs } from './fsrs';
import { getHeroStats } from './heroStats';
import { reviewFlashcard } from './rewards';
import type { UpgradeId } from './siegeBattle';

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

export const UPGRADE_VALUES: Record<UpgradeId, number> = {
  atk: 3,
  maxHp: 20,
  def: 2,
  critChance: 0.02,
  gold: 0.05,
};

export function applyUpgrade(hero: HeroState, id: UpgradeId): HeroState {
  const key = id === 'gold' ? 'goldMultiplier' : id;
  return { ...hero, [key]: hero[key] + UPGRADE_VALUES[id] };
}

function applyEvent(data: AppStorage, event: BattleEvent, now: Date): AppStorage {
  const { hero } = data;
  const withHero = (next: HeroState): AppStorage => ({ ...data, hero: next });
  switch (event.type) {
    case 'review': {
      const card = data.cards.find((c) => c.id === event.cardId);
      if (!card) return data;
      const replace = (next: typeof card) => data.cards.map((c) => (c.id === next.id ? next : c));
      if (!event.rewarded) {
        return { ...data, cards: replace({ ...card, fsrs: reviewFsrs(card.fsrs, event.grade, now) }) };
      }
      const result = reviewFlashcard(hero, card, event.grade, now, getHeroStats(hero).reserveMultiplier);
      return { ...data, cards: replace(result.card), hero: gainXp(result.hero, result.reward.xp) };
    }
    case 'gold':
      return withHero({ ...hero, gold: hero.gold + event.amount });
    case 'xp':
      return withHero(gainXp(hero, event.amount));
    case 'shards':
      return withHero(grantShards(hero, event.amount, now, getHeroStats(hero).reserveMultiplier).hero);
    case 'chest': {
      const relicLevels = { ...hero.relicLevels };
      for (const id of event.relicIds) relicLevels[id] = (relicLevels[id] ?? 0) + 1;
      return withHero({ ...hero, relicLevels });
    }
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
