import { createRushWaves } from '../data/enemies';
import type { BattleEvent, BattleFx } from '../types/battle';
import type { AnswerMode, ReviewGrade } from '../types/card';
import type { Enemy } from '../types/game';
import { requeue } from './answer';
import { rollChests } from './chest';
import type { EffectiveStats } from './heroStats';
import { FLASHCARD_XP } from './rewards';
import { nextRandom } from './rng';

export const ATTACK_INTERVAL_MS = 1600;
export const CARD_LOCK_MS = 300;
export const COMBO_STEP = 0.05;
export const CHARGE_PER_ANSWER = 25;
export const WAVE_HEAL_PCT = 0.3;
export const IDLE_LIMIT_MS = 10_000; // これ以上無回答ならヒーローの自動攻撃だけ止める

export interface RushCard {
  id: string;
  answerMode: AnswerMode;
}

export interface RushState {
  stage: number;
  stats: EffectiveStats;
  waves: Enemy[];
  enemyHp: number[];
  wave: number;
  hp: number;
  shield: number;
  queue: string[];
  modes: Record<string, AnswerMode>;
  turn: number; // 出題のたびに増える（選択肢の並べ替えや入力欄の初期化に使う）
  flipped: boolean;
  lockMs: number;
  attackMs: number;
  idleMs: number; // 最後にめくるか回答してからの時間
  combo: number;
  charge: number;
  answers: number; // 報酬対象の回答数（雷撃の発動に使う）
  autoBurst: boolean;
  paused: boolean;
  phase: 'fighting' | 'victory' | 'defeat';
  lastMiss: string | null; // 直前に再出題となったカード
  goldEarned: number;
  drops: string[];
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
  const waves = createRushWaves(stage);
  return {
    stage,
    stats,
    waves,
    enemyHp: waves.map((w) => w.hp),
    wave: 0,
    hp: stats.maxHp,
    shield: stats.startShield,
    queue: cards.map((c) => c.id),
    modes: Object.fromEntries(cards.map((c) => [c.id, c.answerMode])),
    turn: 0,
    flipped: false,
    lockMs: CARD_LOCK_MS,
    attackMs: 0,
    idleMs: 0,
    combo: 0,
    charge: 0,
    answers: 0,
    autoBurst: true,
    paused: false,
    phase: 'fighting',
    lastMiss: null,
    goldEarned: 0,
    drops: [],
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

// 倒れた敵の報酬を払い、次のウェーブへ進む
function settle(s: RushState): void {
  while (s.phase === 'fighting' && s.enemyHp[s.wave]! <= 0) {
    const enemy = s.waves[s.wave]!;
    const gold = Math.round(enemy.gold * s.stats.goldMultiplier);
    s.goldEarned += gold;
    s.events.push({ type: 'gold', amount: gold });
    s.events.push({ type: 'xp', amount: (enemy.role === 'boss' ? 20 : FLASHCARD_XP) * s.stage });
    s.fx.push({ kind: 'defeat' });
    if (enemy.role === 'boss') {
      const chest = rollChests(s.stats, s.seed);
      s.seed = chest.seed;
      s.drops = chest.relicIds;
      s.phase = 'victory';
      s.events.push(
        { type: 'chest', relicIds: chest.relicIds },
        { type: 'stageCleared', mode: 'rush', stage: s.stage },
        { type: 'runEnded' },
      );
    } else {
      s.wave += 1;
      s.attackMs = 0;
      s.hp = Math.min(s.stats.maxHp, s.hp + Math.round(s.stats.maxHp * WAVE_HEAL_PCT));
    }
  }
}

function hitEnemy(s: RushState, amount: number): void {
  s.enemyHp[s.wave] = Math.max(0, s.enemyHp[s.wave]! - amount);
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

function autoAttack(s: RushState, idle: boolean): void {
  if (!idle) {
    const hit = rollCrit(s, s.stats.atk);
    hitEnemy(s, hit.amount);
    s.fx.push({ kind: 'heroAttack', ...hit });
    if (s.enemyHp[s.wave]! <= 0) {
      settle(s);
      return;
    }
  }
  const raw = s.waves[s.wave]!.atk * s.stats.enemyAtkMultiplier - s.stats.def * 0.6;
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

function answer(s: RushState, grade: ReviewGrade, rewarded: boolean, again: boolean): void {
  const cardId = s.queue[0]!;
  s.events.push({ type: 'review', cardId, grade, rewarded });
  s.lastMiss = again ? cardId : null;
  s.queue = requeue(s.queue, again);
  s.turn += 1;
  s.flipped = false;
  s.lockMs = CARD_LOCK_MS;
  s.idleMs = 0;

  if (!rewarded) {
    const shield = Math.round(s.stats.def * 2);
    s.shield += shield;
    s.combo = 0;
    s.fx.push({ kind: 'shield', amount: shield });
    return;
  }
  const hit = rollCrit(s, s.stats.atk * s.stats.strikeMultiplier * (1 + s.combo));
  hitEnemy(s, hit.amount);
  s.fx.push({ kind: 'strike', ...hit });
  s.combo = Math.min(s.stats.comboCap, Math.round((s.combo + COMBO_STEP) * 100) / 100);
  s.charge = Math.min(100, s.charge + CHARGE_PER_ANSWER);
  s.answers += 1;
  if (s.stats.lightningEvery > 0 && s.answers % s.stats.lightningEvery === 0) {
    const amount = Math.round(s.stats.atk * s.stats.lightningDamage);
    // 全体雷撃：残っているウェーブすべてに当たる
    s.enemyHp = s.enemyHp.map((hp, i) => (i >= s.wave ? Math.max(0, hp - amount) : hp));
    s.fx.push({ kind: 'lightning', amount, crit: false });
  }
  settle(s);
  if (s.phase === 'fighting' && s.autoBurst && s.charge >= 100) fireBurst(s);
}

// 無視する操作では同じオブジェクトを返す
export function rushReducer(state: RushState, action: RushAction): RushState {
  if (state.phase !== 'fighting') return state;
  if (action.type === 'togglePause') return { ...state, paused: !state.paused, events: [], fx: [] };
  if (state.paused) return state;
  const s: RushState = { ...state, enemyHp: [...state.enemyHp], events: [], fx: [] };
  const mode = s.modes[s.queue[0] ?? ''];
  const ready = s.lockMs <= 0 && mode !== undefined;

  switch (action.type) {
    case 'tick':
      s.lockMs = Math.max(0, s.lockMs - action.dt);
      s.attackMs += action.dt;
      s.idleMs += action.dt;
      while (s.phase === 'fighting' && s.attackMs >= ATTACK_INTERVAL_MS) {
        s.attackMs -= ATTACK_INTERVAL_MS;
        // attackMsの余りを引くと、この攻撃が起きた時点の無回答時間になる
        autoAttack(s, s.idleMs - s.attackMs >= IDLE_LIMIT_MS);
      }
      return s;
    case 'flip':
      if (!ready || mode !== 'self-grade' || s.flipped) return state;
      s.flipped = true;
      s.idleMs = 0;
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
