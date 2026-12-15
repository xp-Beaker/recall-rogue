import { describe, expect, it } from 'vitest';
import {
  ATTACK_INTERVAL_MS,
  createRushBattle,
  IDLE_LIMIT_MS,
  rushReducer,
  type RushAction,
  type RushState,
} from '../src/engine/flashcardBattle';
import { buyUpgrade } from '../src/engine/forge';
import { getHeroStats } from '../src/engine/heroStats';
import { applyBattleEvents } from '../src/engine/progression';
import { createDefaultStorage } from '../src/storage/persistence';
import type { AppStorage } from '../src/types/settings';
import { makeHero } from './helpers';

const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id, answerMode: 'self-grade' as const }));
const start = (overrides = {}, stage = 1) =>
  createRushBattle({ stage, stats: getHeroStats(makeHero({ critChance: 0, ...overrides })), cards, seed: 1 });
const run = (state: RushState, ...actions: RushAction[]) => actions.reduce(rushReducer, state);
const wait: RushAction = { type: 'tick', dt: 300 };
const good: RushAction[] = [wait, { type: 'flip' }, { type: 'grade', grade: 'good' }];

describe('flashcard rush', () => {
  it('ignores flip and grade during the 0.3s lock, and grade before flip', () => {
    const s = start();
    expect(rushReducer(s, { type: 'flip' })).toBe(s);
    const ready = run(s, wait);
    expect(rushReducer(ready, { type: 'grade', grade: 'good' })).toBe(ready);
    const answered = run(s, ...good);
    expect(answered.turn).toBe(1);
    expect(rushReducer(answered, { type: 'flip' })).toBe(answered);
  });

  it('gives identical combat results for every grade', () => {
    const results = (['again', 'hard', 'good', 'easy'] as const).map((grade) => {
      const s = run(start(), wait, { type: 'flip' }, { type: 'grade', grade });
      return [s.enemyHp, s.charge, s.combo, s.events.map((e) => (e.type === 'review' ? e.rewarded : e.type))];
    });
    for (const r of results) expect(r).toEqual(results[0]);
  });

  it('brings an Again card back after two other cards', () => {
    const s = run(start(), wait, { type: 'flip' }, { type: 'grade', grade: 'again' });
    expect(s.queue).toEqual(['b', 'c', 'a', 'd']);
    expect(s.lastMiss).toBe('a');
  });

  it('turns a wrong objective answer into a shield with no reward', () => {
    const s = createRushBattle({
      stage: 1,
      stats: getHeroStats(makeHero()),
      cards: [{ id: 'q', answerMode: 'multiple-choice' }],
      seed: 1,
    });
    const next = run(s, wait, { type: 'judge', correct: false });
    expect(next.shield).toBe(10);
    expect(next.charge).toBe(0);
    expect(next.events).toEqual([{ type: 'review', cardId: 'q', grade: 'again', rewarded: false }]);
  });

  it('fires the burst at full charge, or on demand when auto is off', () => {
    const base = { ...start({}, 5), charge: 75 };
    const auto = run(base, ...good);
    expect(auto.charge).toBe(0);
    expect(auto.fx.some((f) => f.kind === 'burst')).toBe(true);
    const manual = run(base, { type: 'toggleAutoBurst' }, ...good);
    expect(manual.charge).toBe(100);
    expect(run(manual, { type: 'burst' }).charge).toBe(0);
  });

  it('strikes every remaining wave with lightning on the 5th answer', () => {
    const base = { ...start({ relicLevels: { lightning_codex: 1 } }, 5), answers: 4 };
    const s = run(base, ...good);
    expect(s.enemyHp[2]).toBe(base.enemyHp[2]! - 120);
  });

  it('freezes while paused', () => {
    const paused = run(start(), { type: 'togglePause' });
    expect(rushReducer(paused, { type: 'tick', dt: 5000 })).toBe(paused);
  });

  it('pays a chest, unlocks the next stage and drops twin chests', () => {
    const tick: RushAction = { type: 'tick', dt: 1600 };
    const s0 = start({ weaponTier: 20, relicLevels: { twin_chest_key: 3 } });
    const s = run(s0, tick, tick, tick);
    expect(s.phase).toBe('victory');
    expect(s.drops).toHaveLength(2);
    expect(s.events.map((e) => e.type)).toEqual(['gold', 'xp', 'chest', 'stageCleared', 'runEnded']);
  });

  it('stops the hero auto attack after 10s without input, so stage 1 cannot be idled through', () => {
    let s = start();
    let lastHeroAttackMs = 0;
    for (let t = 100; s.phase === 'fighting' && t <= 600_000; t += 100) {
      s = rushReducer(s, { type: 'tick', dt: 100 });
      if (s.fx.some((f) => f.kind === 'heroAttack')) lastHeroAttackMs = t;
    }
    expect(lastHeroAttackMs).toBeGreaterThan(0);
    expect(lastHeroAttackMs).toBeLessThan(IDLE_LIMIT_MS);
    expect(s.phase).toBe('defeat');
  });

  it('resumes the auto attack after a flip or an answer', () => {
    const attack: RushAction = { type: 'tick', dt: ATTACK_INTERVAL_MS };
    let idle = start();
    while (idle.idleMs < IDLE_LIMIT_MS + ATTACK_INTERVAL_MS) idle = rushReducer(idle, attack);
    expect(idle.phase).toBe('fighting');
    expect(idle.fx.some((f) => f.kind === 'heroAttack')).toBe(false);

    const flipped = rushReducer(idle, { type: 'flip' });
    const answered = rushReducer(flipped, { type: 'grade', grade: 'good' });
    for (const resumed of [flipped, answered]) {
      expect(resumed.idleMs).toBe(0);
      expect(rushReducer(resumed, attack).fx.some((f) => f.kind === 'heroAttack')).toBe(true);
    }
  });

  // PLANの「Stage1～10は獲得Goldを全額強化へ回せば1回で突破できる」を確かめる
  it('clears stages 1-10 in one try each when all gold goes into the forge', () => {
    const now = new Date(2026, 11, 14);
    let data: AppStorage = createDefaultStorage({ now, language: 'en' });
    for (let stage = 1; stage <= 10; stage += 1) {
      let s = createRushBattle({ stage, stats: getHeroStats(data.hero), cards, seed: stage * 7 });
      // 3秒に1回答える想定
      for (let t = 1; s.phase === 'fighting' && t < 3000; t += 1) {
        const actions: RushAction[] = [{ type: 'tick', dt: 100 }];
        if (t % 30 === 0) actions.push({ type: 'flip' }, { type: 'grade', grade: 'good' });
        for (const action of actions) {
          const next = rushReducer(s, action);
          if (next !== s) data = applyBattleEvents(data, next.events, now);
          s = next;
        }
      }
      expect(s.phase, `stage ${stage}`).toBe('victory');
      for (;;) {
        const gold = data.hero.gold;
        for (const kind of ['weapon', 'weapon', 'armor'] as const) data.hero = buyUpgrade(data.hero, kind, 1);
        if (data.hero.gold === gold) break;
      }
    }
    expect(data.hero.maxUnlockedRushStage).toBe(11);
  });
});
