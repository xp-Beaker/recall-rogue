export type ClassId = 'scholar' | 'knight' | 'alchemist';

export interface HeroClass {
  id: ClassId;
  shardCost: number;
  atk: number; // 以下はすべて実効値への乗数
  maxHp: number;
  def: number;
  gold: number;
  strike: number;
}

export const HERO_CLASSES: readonly HeroClass[] = [
  { id: 'scholar', shardCost: 200, atk: 1, maxHp: 1, def: 1, gold: 1, strike: 1.2 },
  { id: 'knight', shardCost: 200, atk: 1, maxHp: 1.3, def: 1.3, gold: 1, strike: 1 },
  { id: 'alchemist', shardCost: 200, atk: 1.1, maxHp: 1, def: 1, gold: 1.4, strike: 1 },
];

export type SkillId = 'eureka' | 'aegis' | 'nova';

export interface BurstSkill {
  id: SkillId;
  shardCost: number;
  damage: number; // ATKへの倍率
  healPct: number;
  shieldPct: number;
}

export const BURST_SKILLS: readonly BurstSkill[] = [
  { id: 'eureka', shardCost: 150, damage: 6, healPct: 0.2, shieldPct: 0 },
  { id: 'aegis', shardCost: 150, damage: 4, healPct: 0.3, shieldPct: 0.5 },
  { id: 'nova', shardCost: 150, damage: 12, healPct: 0, shieldPct: 0 },
];

export const getClass = (id: string) => HERO_CLASSES.find((c) => c.id === id) ?? HERO_CLASSES[0]!;
export const getSkill = (id: string) => BURST_SKILLS.find((s) => s.id === id) ?? BURST_SKILLS[0]!;
