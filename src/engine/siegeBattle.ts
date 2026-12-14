import { createSiegeBoss } from '../data/enemies';
import type { BattleEvent, BattleFx } from '../types/battle';
import type { AnswerMode, ReviewGrade, StudyCard } from '../types/card';
import type { Enemy } from '../types/game';
import { requeue } from './answer';
import { rollChests } from './chest';
import type { EffectiveStats } from './heroStats';
import { SIEGE_DEFEAT_SHARDS } from './rewards';
import { nextRandom, shuffle } from './rng';
import { getSiegeDps } from './scaling';

export const PROBLEM_LOCK_MS = 1000;
export const BOSS_ATTACK_INTERVAL_MS = 2000; // 被ダメージは連続で、これは演出の間隔
export const BREAKTHROUGH_MULTIPLIER = 6;
export const CLEAR_BONUS_RATIO = 0.5;
export const SIEGE_XP = 40;

const TIER_DAMAGE: Record<StudyCard['difficultyTier'], number> = { 1: 1, 2: 1.25, 3: 1.5 };

export interface SiegeProblem {
  id: string;
  answerMode: AnswerMode;
  difficultyTier: StudyCard['difficultyTier'];
}

export type UpgradeId = 'atk' | 'maxHp' | 'def' | 'critChance' | 'gold';
const UPGRADES: readonly UpgradeId[] = ['atk', 'maxHp', 'def', 'critChance', 'gold'];

export type SiegePhase = 'solving' | 'lastStand' | 'victory' | 'lastStandKill' | 'defeat';

export interface SiegeState {
  stage: number;
  stats: EffectiveStats;
  boss: Enemy;
  bossHp: number;
  hp: number;
  shield: number;
  queue: string[];
  problems: Record<string, SiegeProblem>;
  turn: number;
  solved: number;
  revealed: boolean;
  lockMs: number;
  attackMs: number;
  timerSpeed: number;
  revived: boolean;
  paused: boolean;
  phase: SiegePhase;
  goldEarned: number;
  drops: string[];
  upgradeOptions: UpgradeId[];
  seed: number;
  events: BattleEvent[];
  fx: BattleFx[];
}

export type SiegeAction =
  | { type: 'tick'; dt: number }
  | { type: 'reveal' }
  | { type: 'grade'; grade: ReviewGrade } // 自己採点（解けた=good、一部=hard）
  | { type: 'judge'; correct: boolean }
  | { type: 'setTimerSpeed'; speed: number }
  | { type: 'togglePause' };

export function createSiegeBattle(options: {
  stage: number;
  stats: EffectiveStats;
  problems: readonly SiegeProblem[];
  timerSpeed: number;
  seed: number;
}): SiegeState {
  const { stage, stats, problems, timerSpeed, seed } = options;
  const boss = createSiegeBoss(stage);
  return {
    stage,
    stats,
    boss,
    bossHp: boss.hp,
    hp: stats.maxHp,
    shield: stats.startShield,
    queue: problems.map((p) => p.id),
    problems: Object.fromEntries(problems.map((p) => [p.id, p])),
    turn: 0,
    solved: 0,
    revealed: false,
    lockMs: PROBLEM_LOCK_MS,
    attackMs: 0,
    timerSpeed,
    revived: false,
    paused: false,
    phase: 'solving',
    goldEarned: 0,
    drops: [],
    upgradeOptions: [],
    seed,
    events: [],
    fx: [],
  };
}

export function getSiegeBattleDps(s: SiegeState): number {
  return getSiegeDps(s.boss.atk * s.stats.enemyAtkMultiplier, s.stats.def, s.timerSpeed);
}

export function getRemainingSeconds(s: SiegeState): number {
  return (s.hp + s.shield) / getSiegeBattleDps(s);
}

export const isSiegeOver = (phase: SiegePhase) => phase !== 'solving' && phase !== 'lastStand';

// 以下の関数は、reducerが複製した状態を書き換える
function takeDamage(s: SiegeState, dt: number): void {
  const damage = (getSiegeBattleDps(s) * dt) / 1000;
  const blocked = Math.min(s.shield, damage);
  s.shield -= blocked;
  s.hp -= damage - blocked;
  if (s.hp > 0) return;
  if (s.stats.reviveHpPct > 0 && !s.revived) {
    s.revived = true;
    s.hp = s.stats.maxHp * s.stats.reviveHpPct;
    s.fx.push({ kind: 'revive', amount: Math.round(s.hp) });
    return;
  }
  s.hp = 0;
  s.phase = 'lastStand';
  s.fx.push({ kind: 'enterLastStand' });
}

// ボス撃破時の報酬。HPを残した勝利だけが次ステージを解放する
function defeatBoss(s: SiegeState, lastStand: boolean): void {
  const rewardRate = lastStand ? s.stats.lastStandRewardMultiplier : 1 + CLEAR_BONUS_RATIO;
  s.goldEarned = Math.round(s.boss.gold * s.stats.goldMultiplier * rewardRate);
  const chest = rollChests(s.stats, s.seed);
  s.seed = chest.seed;
  s.drops = chest.relicIds;
  s.phase = lastStand ? 'lastStandKill' : 'victory';
  s.fx.push({ kind: 'defeat' });
  s.events.push(
    { type: 'gold', amount: s.goldEarned },
    { type: 'xp', amount: Math.round(SIEGE_XP * s.stage * (lastStand ? s.stats.lastStandRewardMultiplier : 1)) },
    { type: 'shards', amount: SIEGE_DEFEAT_SHARDS },
    { type: 'chest', relicIds: chest.relicIds },
  );
  if (!lastStand) {
    s.events.push({ type: 'stageCleared', mode: 'siege', stage: s.stage });
    s.upgradeOptions = shuffle(UPGRADES, s.seed).slice(0, 3);
  }
}

function submit(s: SiegeState, grade: ReviewGrade, success: boolean): void {
  const cardId = s.queue[0]!;
  const problem = s.problems[cardId]!;
  const lastStand = s.phase === 'lastStand';
  s.events.push({ type: 'review', cardId, grade, rewarded: false });

  if (success) {
    const [roll, seed] = nextRandom(s.seed);
    s.seed = seed;
    const crit = roll < s.stats.critChance;
    const amount = Math.round(
      s.stats.atk *
        BREAKTHROUGH_MULTIPLIER *
        TIER_DAMAGE[problem.difficultyTier] *
        (crit ? s.stats.critMultiplier : 1) *
        (lastStand ? s.stats.lastStandDamageMultiplier : 1),
    );
    s.bossHp = Math.max(0, s.bossHp - amount);
    s.solved += 1;
    s.fx.push({ kind: lastStand ? 'lastStand' : 'breakthrough', amount, crit });
    if (s.bossHp <= 0) defeatBoss(s, lastStand);
  }
  // 執念の一撃は1問だけ
  if (lastStand && s.phase === 'lastStand') s.phase = 'defeat';
  if (isSiegeOver(s.phase)) {
    s.events.push({ type: 'runEnded' });
    return;
  }
  s.queue = requeue(s.queue, grade === 'again');
  s.turn += 1;
  s.revealed = false;
  s.lockMs = PROBLEM_LOCK_MS;
}

// 無視する操作では同じオブジェクトを返す
export function siegeReducer(state: SiegeState, action: SiegeAction): SiegeState {
  if (isSiegeOver(state.phase)) return state;
  if (action.type === 'togglePause') return { ...state, paused: !state.paused, events: [], fx: [] };
  if (action.type === 'setTimerSpeed') return { ...state, timerSpeed: action.speed, events: [], fx: [] };
  if (state.paused) return state;
  const s: SiegeState = { ...state, events: [], fx: [] };
  const mode = s.problems[s.queue[0] ?? '']?.answerMode;
  const ready = s.lockMs <= 0 && mode !== undefined;

  switch (action.type) {
    case 'tick':
      s.lockMs = Math.max(0, s.lockMs - action.dt);
      if (s.phase === 'solving') {
        s.attackMs += action.dt;
        if (s.attackMs >= BOSS_ATTACK_INTERVAL_MS) {
          s.attackMs %= BOSS_ATTACK_INTERVAL_MS;
          const amount = Math.round((getSiegeBattleDps(s) * BOSS_ATTACK_INTERVAL_MS) / 1000);
          s.fx.push({ kind: 'enemyAttack', amount });
        }
        takeDamage(s, action.dt);
      }
      return s;
    case 'reveal':
      if (!ready || mode !== 'self-grade' || s.revealed) return state;
      s.revealed = true;
      return s;
    case 'grade':
      if (!ready || mode !== 'self-grade' || !s.revealed) return state;
      submit(s, action.grade, true); // 自己評価はダメージに影響しない
      return s;
    case 'judge':
      if (!ready || mode === 'self-grade') return state;
      submit(s, action.correct ? 'good' : 'again', action.correct);
      return s;
  }
}
