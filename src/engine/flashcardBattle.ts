import { createRushBoss, createRushMob } from '../data/enemies';
import type { BattleEvent, BattleFx } from '../types/battle';
import type { AnswerMode, ReviewGrade } from '../types/card';
import type { Enemy } from '../types/game';
import { requeue } from './answer';
import { rollChestCount } from './chest';
import type { EffectiveStats } from './heroStats';
import { nextRandom } from './rng';

export const CARD_LOCK_MS = 300;
export const COMBO_STEP = 0.05;
export const CHARGE_PER_ANSWER = 25;
export const BOSS_AFTER_ANSWERS = 25; // この回答数に達したらボスが出る（誤答も数える）
export const KILL_HEAL_PCT = 0.15;
export const COUNTER_DELAY_MS = 450; // 自分の攻撃から敵の反撃までの間
export const MOB_XP = 1; // 雑魚は数が多いので、1体のXPは小さくする
export const ENEMY_COUNTER_MULT = 1.6; // 1問ごとの反撃係数（旧1.6秒自動攻撃の約1.6回分相当）

export interface RushCard {
  id: string;
  answerMode: AnswerMode;
}

export interface RushState {
  stage: number;
  stats: EffectiveStats;
  enemy: Enemy;
  enemyHp: number;
  kills: number; // 倒した雑魚の数
  pendingCounterMs: number; // 0は予約中の反撃なし
  hp: number;
  shield: number;
  queue: string[];
  modes: Record<string, AnswerMode>;
  turn: number; // 回答のたびに増える（回答数。選択肢の並べ替えや入力欄の初期化にも使う）
  flipped: boolean;
  lockMs: number;
  combo: number;
  charge: number;
  answers: number; // 報酬対象の回答数（雷撃の発動に使う）
  autoBurst: boolean;
  paused: boolean;
  phase: 'fighting' | 'victory' | 'defeat';
  lastMiss: string | null; // 直前に再出題となったカード
  goldEarned: number;
  chests: number;
  seed: number;
  events: BattleEvent[];
  fx: BattleFx[];
}

export type RushAction =
  | { type: 'tick'; dt: number }
  | { type: 'flip' }
  | { type: 'grade'; grade: ReviewGrade } // 自己評価カード
  | { type: 'judge'; correct: boolean } // 選択・短答カード
  | { type: 'burst' }
  | { type: 'togglePause' }
  | { type: 'toggleAutoBurst' };

export function createRushBattle(options: {
  stage: number;
  stats: EffectiveStats;
  cards: readonly RushCard[]; // 出題順に並べて渡す
  seed: number;
}): RushState {
  const { stage, stats, cards, seed } = options;
  const enemy = createRushMob(stage, 0);
  return {
    stage,
    stats,
    enemy,
    enemyHp: enemy.hp,
    kills: 0,
    pendingCounterMs: 0,
    hp: stats.maxHp,
    shield: stats.startShield,
    queue: cards.map((c) => c.id),
    modes: Object.fromEntries(cards.map((c) => [c.id, c.answerMode])),
    turn: 0,
    flipped: false,
    lockMs: CARD_LOCK_MS,
    combo: 0,
    charge: 0,
    answers: 0,
    autoBurst: true,
    paused: false,
    phase: 'fighting',
    lastMiss: null,
    goldEarned: 0,
    chests: 0,
    seed,
    events: [],
    fx: [],
  };
}

// 以下の関数は、reducerが複製した状態を書き換える
function rollCrit(s: RushState, base: number): { amount: number; crit: boolean } {
  const [value, seed] = nextRandom(s.seed);
  s.seed = seed;
  const crit = value < s.stats.critChance;
  return { amount: Math.round(base * (crit ? s.stats.critMultiplier : 1)), crit };
}

function spawn(s: RushState, enemy: Enemy): void {
  s.enemy = enemy;
  s.enemyHp = enemy.hp;
  s.pendingCounterMs = 0;
}

// 倒れた敵の報酬を払い、次の敵を出す
function settle(s: RushState): void {
  if (s.phase !== 'fighting' || s.enemyHp > 0) return;
  const boss = s.enemy.role === 'boss';
  const gold = Math.round(s.enemy.gold * s.stats.goldMultiplier);
  s.goldEarned += gold;
  s.pendingCounterMs = 0;
  s.events.push({ type: 'gold', amount: gold });
  s.events.push({ type: 'xp', amount: (boss ? 20 : MOB_XP) * s.stage });
  s.fx.push({ kind: 'defeat' });
  if (boss) {
    const chest = rollChestCount(s.stats, s.seed);
    s.seed = chest.seed;
    s.chests = chest.count;
    s.phase = 'victory';
    s.events.push(
      { type: 'chest', count: chest.count },
      { type: 'stageCleared', mode: 'rush', stage: s.stage },
      { type: 'runEnded' },
    );
    return;
  }
  s.kills += 1;
  s.hp = Math.min(s.stats.maxHp, s.hp + Math.round(s.stats.maxHp * KILL_HEAL_PCT));
  spawn(s, s.turn >= BOSS_AFTER_ANSWERS ? createRushBoss(s.stage) : createRushMob(s.stage, s.kills));
}

function hitEnemy(s: RushState, amount: number): void {
  s.enemyHp = Math.max(0, s.enemyHp - amount);
}

function fireBurst(s: RushState): void {
  const { skill, atk, maxHp } = s.stats;
  const hit = rollCrit(s, atk * skill.damage);
  s.charge = 0;
  hitEnemy(s, hit.amount);
  s.fx.push({ kind: 'burst', ...hit });
  if (skill.healPct > 0) {
    const heal = Math.round(maxHp * skill.healPct);
    s.hp = Math.min(maxHp, s.hp + heal);
    s.fx.push({ kind: 'heal', amount: heal });
  }
  if (skill.shieldPct > 0) {
    const shield = Math.round(maxHp * skill.shieldPct);
    s.shield = Math.max(s.shield, shield);
    s.fx.push({ kind: 'shield', amount: shield });
  }
  settle(s);
}

// 予約した反撃を実行する
function counterAttack(s: RushState): void {
  s.pendingCounterMs = 0;
  const raw = s.enemy.atk * ENEMY_COUNTER_MULT * s.stats.enemyAtkMultiplier - s.stats.def * 0.6;
  const damage = Math.max(1, Math.round(raw));
  const blocked = Math.min(s.shield, damage);
  s.shield -= blocked;
  s.hp = Math.max(0, s.hp - (damage - blocked));
  s.fx.push({ kind: 'enemyAttack', amount: damage });
  if (s.hp <= 0) {
    s.phase = 'defeat';
    s.events.push({ type: 'runEnded' });
  }
}

function strike(s: RushState): void {
  const hit = rollCrit(s, s.stats.atk * s.stats.strikeMultiplier * (1 + s.combo));
  hitEnemy(s, hit.amount);
  s.fx.push({ kind: 'strike', ...hit });
  s.combo = Math.min(s.stats.comboCap, Math.round((s.combo + COMBO_STEP) * 100) / 100);
  s.charge = Math.min(100, s.charge + CHARGE_PER_ANSWER);
  s.answers += 1;
  if (s.stats.lightningEvery > 0 && s.answers % s.stats.lightningEvery === 0) {
    const amount = Math.round(s.stats.atk * s.stats.lightningDamage);
    hitEnemy(s, amount);
    s.fx.push({ kind: 'lightning', amount, crit: false });
  }
  settle(s);
  if (s.phase === 'fighting' && s.autoBurst && s.charge >= 100) fireBurst(s);
}

function answer(s: RushState, grade: ReviewGrade, rewarded: boolean, again: boolean): void {
  const cardId = s.queue[0]!;
  s.events.push({ type: 'review', cardId, grade, rewarded });
  // 前の反撃が未発火なら先に受ける（連打で反撃を消せないようにする）
  if (s.pendingCounterMs > 0) counterAttack(s);
  if (s.phase !== 'fighting') return;
  s.lastMiss = again ? cardId : null;
  s.queue = requeue(s.queue, again);
  s.turn += 1;
  s.flipped = false;
  s.lockMs = CARD_LOCK_MS;

  const enemyBefore = s.enemy.id;
  if (rewarded) {
    strike(s);
  } else {
    const shield = Math.round(s.stats.def * 2);
    s.shield += shield;
    s.combo = 0;
    s.fx.push({ kind: 'shield', amount: shield });
  }
  if (s.phase !== 'fighting') return;
  if (s.turn >= BOSS_AFTER_ANSWERS && s.enemy.role === 'mob') spawn(s, createRushBoss(s.stage));
  // 同じ敵が生き残っていれば反撃を予約する（この回答で倒した敵や、出たばかりの敵は反撃しない）
  if (s.enemy.id === enemyBefore) s.pendingCounterMs = COUNTER_DELAY_MS;
}

// 無視する操作では同じオブジェクトを返す
export function rushReducer(state: RushState, action: RushAction): RushState {
  if (state.phase !== 'fighting') return state;
  if (action.type === 'togglePause') return { ...state, paused: !state.paused, events: [], fx: [] };
  if (state.paused) return state;
  const s: RushState = { ...state, events: [], fx: [] };
  const mode = s.modes[s.queue[0] ?? ''];
  const ready = s.lockMs <= 0 && mode !== undefined;

  switch (action.type) {
    case 'tick':
      if (s.lockMs <= 0 && s.pendingCounterMs <= 0) return state;
      s.lockMs = Math.max(0, s.lockMs - action.dt);
      if (s.pendingCounterMs > 0) {
        s.pendingCounterMs = Math.max(0, s.pendingCounterMs - action.dt);
        if (s.pendingCounterMs === 0) counterAttack(s);
      }
      return s;
    case 'flip':
      if (!ready || mode !== 'self-grade' || s.flipped) return state;
      s.flipped = true;
      return s;
    case 'grade':
      if (!ready || mode !== 'self-grade' || !s.flipped) return state;
      // 評価はFSRSの間隔と再出題だけに使い、戦闘効果と報酬は同じ
      answer(s, action.grade, true, action.grade === 'again');
      return s;
    case 'judge':
      if (!ready || mode === 'self-grade') return state;
      answer(s, action.correct ? 'good' : 'again', action.correct, !action.correct);
      return s;
    case 'burst':
      if (s.charge < 100) return state;
      fireBurst(s);
      return s;
    case 'toggleAutoBurst':
      s.autoBurst = !s.autoBurst;
      return s;
  }
}
