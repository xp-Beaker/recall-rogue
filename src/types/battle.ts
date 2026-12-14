import type { ReviewGrade } from './card';

export type BattleFx =
  | { kind: 'heroAttack' | 'strike' | 'burst' | 'lightning' | 'breakthrough' | 'lastStand'; amount: number; crit: boolean }
  | { kind: 'enemyAttack'; amount: number }
  | { kind: 'shield' | 'heal' | 'revive'; amount: number }
  | { kind: 'defeat' | 'enterLastStand' };

// 永続データへ反映する出来事。1回の状態遷移で発生した分だけを持つ
export type BattleEvent =
  | { type: 'review'; cardId: string; grade: ReviewGrade; rewarded: boolean }
  | { type: 'gold'; amount: number }
  | { type: 'xp'; amount: number }
  | { type: 'chest'; relicIds: string[] }
  | { type: 'shards'; amount: number }
  | { type: 'stageCleared'; mode: 'rush' | 'siege'; stage: number }
  | { type: 'runEnded' };
