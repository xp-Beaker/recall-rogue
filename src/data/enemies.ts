import type { Enemy } from '../types/game';
import type { LocalizedText } from '../types/settings';
import { getRushBossStats, getSiegeBossStats } from '../engine/scaling';

// Stage11以降は同じ順で繰り返す
const RUSH_BOSSES: LocalizedText[] = [
  { en: 'Memory Slime King', ja: '記憶スライム王' },
  { en: 'Cramming Golem', ja: '一夜漬けゴーレム' },
  { en: 'Echo Bat Baron', ja: '残響バット男爵' },
  { en: 'Distraction Imp Lord', ja: '気散じの小鬼長' },
  { en: 'Amnesia Wyrm', ja: '健忘ワーム' },
  { en: 'Fog Wraith', ja: '霧の亡霊' },
  { en: 'Procrastination Ogre', ja: '先延ばしオーガ' },
  { en: 'Mirage Chimera', ja: 'うろ覚えキマイラ' },
  { en: 'Oblivion Knight', ja: '忘却の騎士' },
  { en: 'Chronos Sphinx', ja: '忘却のスフィンクス' },
];

const RUSH_MOBS: LocalizedText[] = [
  { en: 'Forget Slime', ja: 'わすれスライム' },
  { en: 'Doze Bat', ja: 'いねむりバット' },
];

const SIEGE_BOSSES: LocalizedText[] = [
  { en: 'Bronze Gatekeeper', ja: '青銅の門番' },
  { en: 'Silver Gatekeeper', ja: '白銀の門番' },
  { en: 'Golden Gatekeeper', ja: '黄金の門番' },
];

// 25問の間に次々と湧くので、1体あたりのGoldは小さくする
const MOB_RATIO = { hp: 0.4, atk: 0.7, gold: 0.03 };
// ボスは強化込みで約5問（合計30問前後で1ステージ）になるHPにする
const BOSS_HP_MULT = 2.6;

// indexは何体目の雑魚か（0始まり）
export function createRushMob(stage: number, index: number): Enemy {
  const boss = getRushBossStats(stage);
  return {
    id: `rush-${stage}-mob-${index + 1}`,
    name: RUSH_MOBS[index % RUSH_MOBS.length]!,
    role: 'mob',
    stage,
    hp: Math.round(boss.hp * MOB_RATIO.hp),
    atk: Math.round(boss.atk * MOB_RATIO.atk),
    gold: Math.round(boss.gold * MOB_RATIO.gold),
  };
}

export function createRushBoss(stage: number): Enemy {
  const boss = getRushBossStats(stage);
  const name = RUSH_BOSSES[(stage - 1) % RUSH_BOSSES.length]!;
  return { id: `rush-${stage}-boss`, name, role: 'boss', stage, ...boss, hp: Math.round(boss.hp * BOSS_HP_MULT) };
}

export function createSiegeBoss(stage: number): Enemy {
  const name = SIEGE_BOSSES[(stage - 1) % SIEGE_BOSSES.length]!;
  return { id: `siege-${stage}-boss`, name, role: 'boss', stage, ...getSiegeBossStats(stage) };
}
