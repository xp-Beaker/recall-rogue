import { describe, expect, it } from 'vitest';
import { getHeroStats } from '../src/engine/heroStats';
import { makeHero } from './helpers';

describe('getHeroStats', () => {
  it('returns base values with the starting class', () => {
    const s = getHeroStats(makeHero());
    expect([s.maxHp, s.atk, s.def, s.critChance, s.critMultiplier, s.goldMultiplier]).toEqual([100, 15, 5, 0.1, 2, 1]);
    expect(s.strikeMultiplier).toBeCloseTo(2.4);
    expect(s.comboCap).toBe(0.5);
    expect(s.startShield).toBe(0);
  });

  it('compounds forge tiers and multiplies stacked relics on top', () => {
    const s = getHeroStats(
      makeHero({ weaponTier: 2, armorTier: 1, critTier: 5, relicLevels: { titan_blade: 2, aegis_heart: 1 } }),
    );
    expect(s.atk).toBeCloseTo(15 * 1.25 ** 2 * 2.6);
    expect(s.maxHp).toBe(260);
    expect(s.def).toBeCloseTo(6.25);
    expect(s.critChance).toBeCloseTo(0.2);
    expect(s.critMultiplier).toBeCloseTo(2.5);
  });

  it('applies class and special relic effects', () => {
    const s = getHeroStats(
      makeHero({ activeClassId: 'knight', relicLevels: { eternal_feather: 1, greed_crown: 1, last_stand_brand: 1 } }),
    );
    expect(s.maxHp).toBe(130);
    expect(s.startShield).toBe(65);
    expect(s.reserveMultiplier).toBe(2);
    expect(s.goldMultiplier).toBeCloseTo(3.5);
    expect(s.enemyAtkMultiplier).toBe(1.25);
    expect(s.lastStandDamageMultiplier).toBe(3);
    expect(s.lastStandRewardMultiplier).toBe(2);
  });
});
