import { describe, expect, it } from 'vitest';
import { buyUpgrade, getTierCost, quoteUpgrade, unlockClass, unlockRelic, unlockSkill } from '../src/engine/forge';
import { makeHero } from './helpers';

const total = (count: number) =>
  Array.from({ length: count }, (_, i) => getTierCost('weapon', i)).reduce((a, b) => a + b, 0);

describe('forge gold upgrades', () => {
  it('buys 1, 10 or as many as affordable', () => {
    const hero = makeHero({ gold: 100_000 });
    expect(buyUpgrade(hero, 'weapon', 1)).toMatchObject({ weaponTier: 1, gold: 100_000 - 40 });
    expect(buyUpgrade(hero, 'weapon', 10)).toMatchObject({ weaponTier: 10, gold: 100_000 - total(10) });
    const max = buyUpgrade(hero, 'weapon', 'max');
    expect(max.gold).toBeGreaterThanOrEqual(0);
    expect(max.gold).toBeLessThan(getTierCost('weapon', max.weaponTier));
  });

  it('buys a partial +10 and nothing when broke', () => {
    expect(quoteUpgrade(makeHero({ gold: total(3) }), 'weapon', 10)).toEqual({ count: 3, cost: total(3) });
    const broke = makeHero();
    expect(buyUpgrade(broke, 'armor', 'max')).toBe(broke);
  });

  it('caps crit tiers', () => {
    expect(buyUpgrade(makeHero({ gold: 1e12 }), 'crit', 'max').critTier).toBe(30);
  });
});

describe('forge shard unlocks', () => {
  it('stacks special relics and refuses common ones or short balances', () => {
    const hero = makeHero({ insightShards: 220 });
    const once = unlockRelic(hero, 'twin_chest_key');
    expect(once).toMatchObject({ insightShards: 120, relicLevels: { twin_chest_key: 1 } });
    expect(unlockRelic(once, 'twin_chest_key').relicLevels['twin_chest_key']).toBe(2);
    expect(unlockRelic(hero, 'titan_blade')).toBe(hero);
    const poor = makeHero({ insightShards: 10 });
    expect(unlockRelic(poor, 'phoenix_oath')).toBe(poor);
  });

  it('charges once for a class or skill and then only equips', () => {
    const knight = unlockClass(makeHero({ insightShards: 200 }), 'knight');
    expect(knight).toMatchObject({ insightShards: 0, activeClassId: 'knight' });
    expect(unlockClass(unlockClass(knight, 'scholar'), 'knight').activeClassId).toBe('knight');
    const nova = unlockSkill(makeHero({ insightShards: 150 }), 'nova');
    expect(nova).toMatchObject({ insightShards: 0, activeSkillId: 'nova' });
  });
});
