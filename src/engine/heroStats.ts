import { getClass, getSkill, type BurstSkill } from '../data/classes';
import { RELICS } from '../data/relics';
import type { HeroState, RelicStat } from '../types/game';

export const WEAPON_GROWTH = 1.25; // 武器1段ごとのATK倍率（複利）
export const ARMOR_HP_GROWTH = 1.3;
export const ARMOR_DEF_GROWTH = 1.25;
export const CRIT_CHANCE_PER_TIER = 0.02;
export const CRIT_MULTIPLIER_PER_TIER = 0.1;
export const BASE_STRIKE_MULTIPLIER = 2;
export const BASE_COMBO_CAP = 0.5;

export interface EffectiveStats {
  maxHp: number;
  atk: number;
  def: number;
  critChance: number;
  critMultiplier: number;
  goldMultiplier: number;
  startShield: number;
  strikeMultiplier: number;
  comboCap: number;
  lastStandDamageMultiplier: number;
  lastStandRewardMultiplier: number;
  twinChestChance: number;
  reserveMultiplier: number;
  reviveHpPct: number;
  rareChestPct: number;
  enemyAtkMultiplier: number;
  lightningEvery: number; // 0は未所持
  lightningDamage: number; // ATKへの倍率
  skill: BurstSkill;
}

// 所持レリックの効果を「1Lvあたりの値×Lv」で合計する
function sumRelics(levels: Record<string, number>): (stat: RelicStat) => number {
  return (stat) =>
    RELICS.reduce((sum, relic) => sum + (relic.effects[stat] ?? 0) * (levels[relic.id] ?? 0), 0);
}

export function getHeroStats(hero: HeroState): EffectiveStats {
  const relic = sumRelics(hero.relicLevels);
  const cls = getClass(hero.activeClassId);
  const maxHp = Math.round(hero.maxHp * ARMOR_HP_GROWTH ** hero.armorTier * (1 + relic('maxHpPct')) * cls.maxHp);
  const lastStand = relic('lastStandDamage');
  const lightning = relic('lightningDamage');
  return {
    maxHp,
    atk: hero.atk * WEAPON_GROWTH ** hero.weaponTier * (1 + relic('atkPct')) * cls.atk,
    def: hero.def * ARMOR_DEF_GROWTH ** hero.armorTier * (1 + relic('defPct')) * cls.def,
    critChance: Math.min(1, hero.critChance + CRIT_CHANCE_PER_TIER * hero.critTier + relic('critChance')),
    critMultiplier: hero.critMultiplier + CRIT_MULTIPLIER_PER_TIER * hero.critTier + relic('critMultiplier'),
    goldMultiplier: hero.goldMultiplier * (1 + relic('goldPct')) * cls.gold,
    startShield: Math.round(maxHp * relic('startShieldPct')),
    strikeMultiplier: (BASE_STRIKE_MULTIPLIER + relic('strikeMultiplier')) * cls.strike,
    comboCap: BASE_COMBO_CAP + relic('comboCap'),
    lastStandDamageMultiplier: lastStand > 0 ? lastStand : 1,
    lastStandRewardMultiplier: 1 + relic('lastStandReward'),
    twinChestChance: Math.min(1, relic('twinChestChance')),
    reserveMultiplier: 1 + relic('reserveRecovery'),
    reviveHpPct: Math.min(1, relic('reviveHpPct')),
    rareChestPct: relic('rareChestPct'),
    enemyAtkMultiplier: 1 + relic('enemyAtkPct'),
    lightningEvery: lightning > 0 ? 5 : 0,
    lightningDamage: lightning,
    skill: getSkill(hero.activeSkillId),
  };
}
