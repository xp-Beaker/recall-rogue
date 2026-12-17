import { describe, expect, it } from 'vitest';
import {
  formatNumber,
  getRushBossStats,
  getSiegeBossStats,
  getSiegeDps,
  getSiegeEnduranceSeconds,
} from '../src/engine/scaling';

// PLAN.mdの表は丸めた目安なので、誤差4%以内で照合する
const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected) / expected).toBeLessThan(0.04);

describe('Flashcard Rush scaling', () => {
  it.each([
    [1, 140, 8, 120],
    [3, 380, 16, 350],
    [5, 1040, 31, 1000],
    [10, 12700, 165, 14200],
  ])('matches the balance table at stage %i', (stage, hp, atk, gold) => {
    const stats = getRushBossStats(stage);
    near(stats.hp, hp);
    near(stats.atk, atk);
    near(stats.gold, gold);
  });

  it('uses the faster growth from stage 11', () => {
    const ratio = (a: number, b: number) => getRushBossStats(b).hp / getRushBossStats(a).hp;
    expect(ratio(9, 10)).toBeCloseTo(1.65, 2);
    expect(ratio(10, 11)).toBeCloseTo(2.3, 2);
    expect(ratio(14, 15)).toBeCloseTo(2.3, 2);
    expect(getRushBossStats(11).atk / getRushBossStats(10).atk).toBeCloseTo(1.85, 1);
    expect(getRushBossStats(11).gold / getRushBossStats(10).gold).toBeCloseTo(2.0, 2);
  });
});

describe('Deep Siege endurance', () => {
  it('lasts about 150 seconds for a level 1 hero at stage 1', () => {
    const boss = getSiegeBossStats(1);
    expect(boss.hp).toBe(450);
    expect(getSiegeDps(boss.atk, 5, 1)).toBeCloseTo(2 / 3);
    expect(getSiegeEnduranceSeconds(100, boss.atk, 5, 1)).toBeCloseTo(150);
  });

  it('doubles the time in Zen mode', () => {
    expect(getSiegeEnduranceSeconds(100, getSiegeBossStats(1).atk, 5, 0.5)).toBeCloseTo(300);
  });

  it('never drops damage below 0.5 per second', () => {
    expect(getSiegeDps(4.5, 1000, 1)).toBe(0.5);
    expect(getSiegeEnduranceSeconds(120, 4.5, 1000, 1)).toBeCloseTo(240);
  });
});

describe('formatNumber', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1.0K'],
    [1234, '1.2K'],
    [45_800, '45.8K'],
    [999_999, '1.0M'],
    [3_400_000, '3.4M'],
    [1_200_000_000, '1.2B'],
    [-1500, '-1.5K'],
    [Infinity, '∞'],
    [1e30, '1.0e+30'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatNumber(value)).toBe(expected);
  });
});
