import { BURST_SKILLS, HERO_CLASSES } from '../data/classes';
import { RELICS } from '../data/relics';
import type { HeroState } from '../types/game';

export type ForgeKind = 'weapon' | 'armor' | 'crit';
export type ForgeAmount = 1 | 10 | 'max';

// 武器2段＋防具1段の費用が、1周の獲得Gold（ステージごとに約1.7倍）に収まる伸び率
const COSTS: Record<ForgeKind, { base: number; growth: number; maxTier: number }> = {
  weapon: { base: 40, growth: 1.3, maxTier: Infinity },
  armor: { base: 60, growth: 1.7, maxTier: Infinity },
  crit: { base: 80, growth: 1.6, maxTier: 30 },
};

const TIER_KEY = { weapon: 'weaponTier', armor: 'armorTier', crit: 'critTier' } as const;

export function getTierCost(kind: ForgeKind, tier: number): number {
  return Math.round(COSTS[kind].base * COSTS[kind].growth ** tier);
}

// 所持Goldの範囲で、指定段数まで何段買えるかと合計費用
export function quoteUpgrade(hero: HeroState, kind: ForgeKind, amount: ForgeAmount): { count: number; cost: number } {
  const limit = amount === 'max' ? Infinity : amount;
  let tier = hero[TIER_KEY[kind]];
  let cost = 0;
  let count = 0;
  while (count < limit && tier < COSTS[kind].maxTier) {
    const next = getTierCost(kind, tier);
    if (!Number.isFinite(next) || cost + next > hero.gold) break;
    cost += next;
    tier += 1;
    count += 1;
  }
  return { count, cost };
}

export function buyUpgrade(hero: HeroState, kind: ForgeKind, amount: ForgeAmount): HeroState {
  const { count, cost } = quoteUpgrade(hero, kind, amount);
  if (count === 0) return hero;
  return { ...hero, gold: hero.gold - cost, [TIER_KEY[kind]]: hero[TIER_KEY[kind]] + count };
}

// 以下のShards解放は、足りないときや対象外のときは同じheroを返す
export function unlockRelic(hero: HeroState, relicId: string): HeroState {
  const cost = RELICS.find((r) => r.id === relicId)?.shardCost;
  if (cost === undefined || hero.insightShards < cost) return hero;
  return {
    ...hero,
    insightShards: hero.insightShards - cost,
    relicLevels: { ...hero.relicLevels, [relicId]: (hero.relicLevels[relicId] ?? 0) + 1 },
  };
}

// 解放済みなら装備の切り替えだけを行う
export function unlockClass(hero: HeroState, classId: string): HeroState {
  const target = HERO_CLASSES.find((c) => c.id === classId);
  if (!target) return hero;
  if (hero.unlockedClasses.includes(classId)) return { ...hero, activeClassId: classId };
  if (hero.insightShards < target.shardCost) return hero;
  return {
    ...hero,
    insightShards: hero.insightShards - target.shardCost,
    unlockedClasses: [...hero.unlockedClasses, classId],
    activeClassId: classId,
  };
}

export function unlockSkill(hero: HeroState, skillId: string): HeroState {
  const target = BURST_SKILLS.find((s) => s.id === skillId);
  if (!target) return hero;
  if (hero.unlockedSkills.includes(skillId)) return { ...hero, activeSkillId: skillId };
  if (hero.insightShards < target.shardCost) return hero;
  return {
    ...hero,
    insightShards: hero.insightShards - target.shardCost,
    unlockedSkills: [...hero.unlockedSkills, skillId],
    activeSkillId: skillId,
  };
}
