import { RELICS } from '../data/relics';
import type { RelicRarity } from '../types/game';
import type { EffectiveStats } from './heroStats';
import { nextRandom } from './rng';

const RARITY_WEIGHT: Record<RelicRarity, number> = { common: 55, rare: 28, epic: 12, legend: 4, mythic: 1 };

// ボス撃破時は個数だけを決め、中身は開けるときに抽選する
export function rollChestCount(stats: EffectiveStats, seed: number): { count: number; seed: number } {
  const [value, next] = nextRandom(seed);
  return { count: value < stats.twinChestChance ? 2 : 1, seed: next };
}

export function rollRelics(stats: EffectiveStats, count: number, seed: number): { relicIds: string[]; seed: number } {
  let s = seed;
  const random = () => {
    const [value, next] = nextRandom(s);
    s = next;
    return value;
  };
  const rarities = Object.keys(RARITY_WEIGHT) as RelicRarity[];
  const weight = (r: RelicRarity) => RARITY_WEIGHT[r] * (r === 'common' ? 1 : 1 + stats.rareChestPct);
  const total = rarities.reduce((sum, r) => sum + weight(r), 0);
  const relicIds = Array.from({ length: count }, () => {
    let roll = random() * total;
    const rarity = rarities.find((r) => (roll -= weight(r)) < 0) ?? 'common';
    const pool = RELICS.filter((relic) => relic.rarity === rarity);
    return pool[Math.floor(random() * pool.length)]!.id;
  });
  return { relicIds, seed: s };
}
