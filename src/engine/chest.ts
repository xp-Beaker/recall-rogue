import { RELICS } from '../data/relics';
import type { RelicRarity } from '../types/game';
import type { EffectiveStats } from './heroStats';
import { nextRandom } from './rng';

const RARITY_WEIGHT: Record<RelicRarity, number> = { common: 55, rare: 28, epic: 12, legend: 4, mythic: 1 };

export function rollChests(stats: EffectiveStats, seed: number): { relicIds: string[]; seed: number } {
  let s = seed;
  const random = () => {
    const [value, next] = nextRandom(s);
    s = next;
    return value;
  };
  const count = random() < stats.twinChestChance ? 2 : 1;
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
