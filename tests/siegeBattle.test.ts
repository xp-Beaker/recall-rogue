import { describe, expect, it } from 'vitest';
import { getHeroStats } from '../src/engine/heroStats';
import { createSiegeBattle, siegeReducer, type SiegeAction, type SiegeState } from '../src/engine/siegeBattle';
import { makeHero } from './helpers';

const problems = ['a', 'b', 'c'].map((id) => ({ id, answerMode: 'self-grade' as const, difficultyTier: 1 as const }));
const start = (overrides = {}) =>
  createSiegeBattle({
    stage: 1,
    stats: getHeroStats(makeHero({ critChance: 0, ...overrides })),
    problems,
    timerSpeed: 1,
    seed: 1,
  });
const run = (state: SiegeState, ...actions: SiegeAction[]) => actions.reduce(siegeReducer, state);
const solve: SiegeAction[] = [{ type: 'tick', dt: 1000 }, { type: 'reveal' }, { type: 'grade', grade: 'good' }];
const drain: SiegeAction = { type: 'tick', dt: 600_000 };

describe('deep siege', () => {
  it('locks each problem for one second', () => {
    const s = start();
    expect(siegeReducer(s, { type: 'reveal' })).toBe(s);
  });

  it('wins with HP left: unlock, upgrades, chest and shards', () => {
    const first = run(start(), ...solve);
    expect(first.bossHp).toBe(90);
    expect(first.phase).toBe('solving');
    const s = run(first, ...solve);
    expect(s.phase).toBe('victory');
    expect(s.upgradeOptions).toHaveLength(3);
    expect(s.events.map((e) => e.type)).toEqual(
      ['review', 'gold', 'xp', 'shards', 'chest', 'stageCleared', 'runEnded'],
    );
  });

  it('enters Last Stand at 0 HP and kills without unlocking the stage', () => {
    const low = { ...run(start(), ...solve), hp: 1 };
    const stand = run(low, drain);
    expect(stand.phase).toBe('lastStand');
    const s = run(stand, ...solve);
    expect(s.phase).toBe('lastStandKill');
    expect(s.drops.length).toBeGreaterThan(0);
    expect(s.goldEarned).toBe(150);
    expect(s.events.some((e) => e.type === 'stageCleared')).toBe(false);
    expect(s.upgradeOptions).toEqual([]);
  });

  it('allows only one more problem in Last Stand', () => {
    const s = run(start(), drain, ...solve);
    expect(s.phase).toBe('defeat');
    expect(siegeReducer(s, { type: 'tick', dt: 1000 })).toBe(s);
  });

  it('triples damage and doubles gold with Last Stand Brand', () => {
    const s = run(start({ relicLevels: { last_stand_brand: 1 } }), drain, ...solve);
    expect(s.phase).toBe('lastStandKill');
    expect(s.goldEarned).toBe(300);
  });

  it('revives once at 40% HP with Phoenix Oath', () => {
    const revived = run(start({ relicLevels: { phoenix_oath: 1 } }), drain);
    expect(revived.phase).toBe('solving');
    expect(revived.hp).toBe(40);
    expect(run(revived, drain).phase).toBe('lastStand');
  });

  it('stops the clock while paused and halves damage in Zen mode', () => {
    const paused = run(start(), { type: 'togglePause' });
    expect(siegeReducer(paused, drain)).toBe(paused);
    const normal = run(start(), { type: 'tick', dt: 1000 });
    const zen = run(start(), { type: 'setTimerSpeed', speed: 0.5 }, { type: 'tick', dt: 1000 });
    expect(100 - zen.hp).toBeCloseTo((100 - normal.hp) / 2);
  });
});
