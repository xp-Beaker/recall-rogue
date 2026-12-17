import { Coins, Sparkles } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { BURST_SKILLS, HERO_CLASSES } from '../data/classes';
import { RELICS } from '../data/relics';
import { buyUpgrade, getTierCost, quoteUpgrade, unlockClass, unlockRelic, unlockSkill, type ForgeKind } from '../engine/forge';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { HeroState, RelicRarity } from '../types/game';
import type { Language } from '../types/settings';
import { Button, RarityBadge, rarityClass } from './ui';

function Row({
  title,
  body,
  rarity,
  badge,
  children,
}: {
  title: string;
  body: string;
  rarity?: RelicRarity; // レリックはレア度の枠色・光彩で囲む
  badge?: string;
  children: ReactNode;
}) {
  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 ${
        rarity ? `rarity-card ${rarityClass(rarity)} rounded-[2px] p-3` : 'py-3'
      }`}
    >
      <div className="min-w-0 flex-1 basis-40">
        {rarity && badge && <RarityBadge rarity={rarity} label={badge} />}
        <p className="font-bold">{title}</p>
        <p className="text-fg-muted">{body}</p>
      </div>
      <div className="flex w-full flex-wrap gap-2 *:flex-1 sm:w-auto sm:*:flex-none">{children}</div>
    </li>
  );
}

export function ForgeView({
  t,
  language,
  hero,
  onChange,
}: {
  t: Messages;
  language: Language;
  hero: HeroState;
  onChange: (update: (hero: HeroState) => HeroState) => void;
}) {
  const [tab, setTab] = useState<'gold' | 'shards'>('gold');
  const gold: { kind: ForgeKind; name: string; effect: string; tier: number }[] = [
    { kind: 'weapon', name: t.weapon, effect: t.weaponEffect, tier: hero.weaponTier },
    { kind: 'armor', name: t.armor, effect: t.armorEffect, tier: hero.armorTier },
    { kind: 'crit', name: t.crit, effect: t.critEffect, tier: hero.critTier },
  ];

  const unlockButton = (
    owned: boolean,
    active: boolean,
    cost: number,
    update: (h: HeroState) => HeroState,
  ) => (
    <Button disabled={active || (!owned && hero.insightShards < cost)} onClick={() => onChange(update)}>
      {active ? t.equipped : owned ? t.equip : `${t.unlock} ${cost}`}
    </Button>
  );

  return (
    <div className="space-y-4">
      <section className="rpg-panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="brand text-lg">{t.forge}</h2>
          <p className="flex flex-wrap gap-2 tabular-nums">
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-line-strong bg-surface-raised px-2.5 py-0.5 text-gold">
              <Coins aria-hidden className="size-4" />
              {formatNumber(hero.gold)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-line-strong bg-surface-raised px-2.5 py-0.5 text-shard">
              <Sparkles aria-hidden className="size-4" />
              {hero.insightShards}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button aria-pressed={tab === 'gold'} onClick={() => setTab('gold')}>
            {t.forgeGoldTab}
          </Button>
          <Button aria-pressed={tab === 'shards'} onClick={() => setTab('shards')}>
            {t.forgeShardTab}
          </Button>
        </div>

        {tab === 'gold' ? (
          <ul className="divide-y divide-line">
            {gold.map(({ kind, name, effect, tier }) => (
              <Row key={kind} title={language === 'ja' ? `${name}（${t.tier} ${tier}）` : `${name} (${t.tier} ${tier})`} body={effect}>
                {([1, 10, 'max'] as const).map((amount) => {
                  const quote = quoteUpgrade(hero, kind, amount);
                  // 買えないときも、次の1段に必要なGoldをグレーで見せる
                  const nextCost = getTierCost(kind, tier);
                  return (
                    <Button key={amount} disabled={quote.count === 0} onClick={() => onChange((h) => buyUpgrade(h, kind, amount))}>
                      <span className="block">{amount === 'max' ? t.max : `+${amount}`}</span>
                      <span className="block text-sm tabular-nums">
                        {quote.count > 0 ? (
                          `+${quote.count} / ${formatNumber(quote.cost)}G`
                        ) : Number.isFinite(nextCost) ? (
                          <span>{formatNumber(nextCost)} G</span>
                        ) : (
                          '—'
                        )}
                      </span>
                    </Button>
                  );
                })}
              </Row>
            ))}
          </ul>
        ) : (
          <div className="space-y-4">
            <h3 className="font-bold">{t.relics}</h3>
            <ul className="space-y-3">
              {RELICS.filter((r) => r.shardCost !== undefined).map((relic) => (
                <Row
                  key={relic.id}
                  rarity={relic.rarity}
                  badge={t.rarity[relic.rarity]}
                  title={`${relic.name[language]} ${t.level}${hero.relicLevels[relic.id] ?? 0}`}
                  body={relic.description[language]}
                >
                  {unlockButton(false, false, relic.shardCost!, (h) => unlockRelic(h, relic.id))}
                </Row>
              ))}
            </ul>
            <h3 className="font-bold">{t.classes}</h3>
            <ul className="divide-y divide-line">
              {HERO_CLASSES.map((c) => (
                <Row key={c.id} title={t.classNames[c.id]} body={t.classEffects[c.id]}>
                  {unlockButton(
                    hero.unlockedClasses.includes(c.id),
                    hero.activeClassId === c.id,
                    c.shardCost,
                    (h) => unlockClass(h, c.id),
                  )}
                </Row>
              ))}
            </ul>
            <h3 className="font-bold">{t.skills}</h3>
            <ul className="divide-y divide-line">
              {BURST_SKILLS.map((s) => (
                <Row key={s.id} title={t.skillNames[s.id]} body={t.skillEffects[s.id]}>
                  {unlockButton(
                    hero.unlockedSkills.includes(s.id),
                    hero.activeSkillId === s.id,
                    s.shardCost,
                    (h) => unlockSkill(h, s.id),
                  )}
                </Row>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
