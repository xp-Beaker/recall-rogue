import type { LocalizedText } from './settings';

export type RelicRarity = 'common' | 'rare' | 'epic' | 'legend' | 'mythic';

export interface HeroState {
  level: number;
  xp: number;
  xpToNext: number;
  gold: number; // 通常強化用、上限なし
  insightShards: number; // 特殊解放専用の日次上限資源
  dailyShardsEarned: number; // 当日の獲得量（上限30）
  dailyShardsDate: string; // 最終獲得日（YYYY-MM-DD）
  reserveShards: number; // 未ログイン日の繰り越し備蓄（上限90）
  maxHp: number;
  atk: number;
  def: number;
  critChance: number;
  critMultiplier: number;
  goldMultiplier: number;
  relicLevels: Record<string, number>;
  unlockedClasses: string[];
  activeClassId: string;
  weaponTier: number;
  armorTier: number;
  critTier: number;
  unlockedSkills: string[]; // 必殺技スタイル
  activeSkillId: string;
  maxUnlockedRushStage: number;
  selectedRushStage: number;
  maxUnlockedSiegeStage: number;
  selectedSiegeStage: number;
  siegeClears: number;
  runsCompleted: number;
  lastActiveDate?: string;
  unopenedChests: number; // まだ開けていないレリック宝箱
  streakDays: number; // 連続学習日数（途切れてもペナルティなし）
  lastStudyDate: string | null; // 最後に回答した日（YYYY-MM-DD）
}

export interface Enemy {
  id: string;
  name: LocalizedText;
  role: 'mob' | 'boss';
  stage: number;
  hp: number;
  atk: number;
  gold: number;
}

// 値は1Lvあたり。割合は小数（0.8は+80%）
export type RelicStat =
  | 'atkPct'
  | 'maxHpPct'
  | 'defPct'
  | 'goldPct'
  | 'critChance'
  | 'critMultiplier'
  | 'strikeMultiplier'
  | 'comboCap'
  | 'lastStandDamage'
  | 'lastStandReward'
  | 'twinChestChance'
  | 'reserveRecovery'
  | 'startShieldPct'
  | 'reviveHpPct'
  | 'rareChestPct'
  | 'enemyAtkPct'
  | 'lightningEvery'
  | 'lightningDamage';

export interface Relic {
  id: string;
  rarity: RelicRarity;
  name: LocalizedText;
  description: LocalizedText;
  effects: Partial<Record<RelicStat, number>>;
  shardCost?: number; // Insight Shardsでの確定解放（Legend・Mythicのみ）
}
