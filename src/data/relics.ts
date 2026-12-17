import type { Relic, RelicRarity } from '../types/game';

// 色が見分けにくくてもレア度が分かるように、形でも区別する
export const RARITY_ICON: Record<RelicRarity, string> = {
  common: '●',
  rare: '◆',
  epic: '▲',
  legend: '★',
  mythic: '✦',
};

export const RELICS: readonly Relic[] = [
  {
    id: 'titan_blade', rarity: 'common',
    name: { en: 'Titan Blade', ja: '巨人の剣' },
    description: { en: 'ATK +80%', ja: 'ATK +80%' },
    effects: { atkPct: 0.8 },
  },
  {
    id: 'aegis_heart', rarity: 'common',
    name: { en: 'Aegis Heart', ja: 'イージスの心臓' },
    description: { en: 'Max HP +100%', ja: '最大HP +100%' },
    effects: { maxHpPct: 1.0 },
  },
  {
    id: 'iron_bastion', rarity: 'common',
    name: { en: 'Iron Bastion', ja: '鉄壁の砦' },
    description: { en: 'DEF +80%', ja: 'DEF +80%' },
    effects: { defPct: 0.8 },
  },
  {
    id: 'midas_coin', rarity: 'rare',
    name: { en: 'Midas Coin', ja: 'ミダスの金貨' },
    description: { en: 'Gold gained +120%', ja: '獲得Gold +120%' },
    effects: { goldPct: 1.2 },
  },
  {
    id: 'fatal_lens', rarity: 'rare',
    name: { en: 'Fatal Lens', ja: '必殺の魔眼' },
    description: { en: 'Crit chance +10%, crit damage +150%', ja: 'クリティカル率 +10%、クリティカル倍率 +150%' },
    effects: { critChance: 0.1, critMultiplier: 1.5 },
  },
  {
    id: 'combo_surge', rarity: 'epic',
    name: { en: 'Combo Surge', ja: '連鎖の嵐' },
    description: { en: 'Knowledge Strike +100%, combo cap +50%', ja: 'Knowledge Strike倍率 +100%、コンボ上限 +50%' },
    effects: { strikeMultiplier: 1.0, comboCap: 0.5 },
  },
  {
    id: 'last_stand_brand', rarity: 'legend',
    name: { en: 'Last Stand Brand', ja: '執念の刻印' },
    description: { en: 'Last Stand damage 300%, defeat rewards +100%', ja: '執念の一撃のダメージ300%、撃破報酬 +100%' },
    effects: { lastStandDamage: 3.0, lastStandReward: 1.0 },
    shardCost: 100,
  },
  {
    id: 'twin_chest_key', rarity: 'legend',
    name: { en: 'Twin Chest Key', ja: '双子宝箱の鍵' },
    description: { en: '35% chance of two relic chests from a boss', ja: 'ボス撃破時、35%で宝箱が2個' },
    effects: { twinChestChance: 0.35 },
    shardCost: 100,
  },
  {
    id: 'eternal_feather', rarity: 'legend',
    name: { en: 'Eternal Feather', ja: '永遠の羽' },
    description: { en: 'Reserve recovery +100%, start with a 50% max HP shield', ja: '備蓄の回収効率 +100%、出撃時に最大HPの50%のシールド' },
    effects: { reserveRecovery: 1.0, startShieldPct: 0.5 },
    shardCost: 100,
  },
  {
    id: 'phoenix_oath', rarity: 'mythic',
    name: { en: 'Phoenix Oath', ja: '不死鳥の誓い' },
    description: { en: 'Once per Siege run, revive at 40% HP', ja: 'Deep Siegeで1出撃につき1回、HP40%で復活' },
    effects: { reviveHpPct: 0.4 },
    shardCost: 150,
  },
  {
    id: 'greed_crown', rarity: 'mythic',
    name: { en: 'Greed Crown', ja: '貪欲の王冠' },
    description: { en: 'Gold +250%, rare chest rate +50%, enemy ATK +25%', ja: '獲得Gold +250%、宝箱レア率 +50%、敵ATK +25%' },
    effects: { goldPct: 2.5, rareChestPct: 0.5, enemyAtkPct: 0.25 },
    shardCost: 150,
  },
  {
    id: 'lightning_codex', rarity: 'mythic',
    name: { en: 'Lightning Codex', ja: '雷鳴の魔導書' },
    description: { en: 'Every 5 answers, lightning deals 800% ATK', ja: '5回回答ごとにATK×800%の雷撃' },
    effects: { lightningEvery: 5, lightningDamage: 8.0 },
    shardCost: 150,
  },
];
