import { useState, type ReactNode } from 'react';
import { BURST_SKILLS, HERO_CLASSES } from '../data/classes';
import { RARITY_ICON, RELICS } from '../data/relics';
import { buyUpgrade, getTierCost, quoteUpgrade, unlockClass, unlockRelic, unlockSkill, type ForgeKind } from '../engine/forge';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { HeroState } from '../types/game';
import type { Language } from '../types/settings';
import { Button, Modal } from './ui';

function Row({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-700 p-2">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-slate-400">{body}</p>
      </div>
      <div className="flex gap-1">{children}</div>
    </li>
  );
}

export function ForgeModal({
  t,
  language,
  hero,
  onChange,
  onClose,
}: {
  t: Messages;
  language: Language;
  hero: HeroState;
  onChange: (update: (hero: HeroState) => HeroState) => void;
  onClose: () => void;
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
    <Modal title={t.forge} onClose={onClose}>
      <p className="mb-2 text-sm">
        {t.gold} {formatNumber(hero.gold)} ・ {t.shards} {hero.insightShards}
      </p>
      <div className="mb-3 flex gap-1">
        <Button aria-pressed={tab === 'gold'} onClick={() => setTab('gold')}>
          {t.forgeGoldTab}
        </Button>
        <Button aria-pressed={tab === 'shards'} onClick={() => setTab('shards')}>
          {t.forgeShardTab}
        </Button>
      </div>

      {tab === 'gold' ? (
        <ul className="space-y-2">
          {gold.map(({ kind, name, effect, tier }) => (
            <Row key={kind} title={language === 'ja' ? `${name}（${t.tier} ${tier}）` : `${name} (${t.tier} ${tier})`} body={effect}>
              {([1, 10, 'max'] as const).map((amount) => {
                const quote = quoteUpgrade(hero, kind, amount);
                // 買えないときも、次の1段に必要なGoldをグレーで見せる
                const nextCost = getTierCost(kind, tier);
                return (
                  <Button key={amount} disabled={quote.count === 0} onClick={() => onChange((h) => buyUpgrade(h, kind, amount))}>
                    <span className="block">{amount === 'max' ? t.max : `+${amount}`}</span>
                    <span className="block text-xs">
                      {quote.count > 0 ? (
                        `+${quote.count} / ${formatNumber(quote.cost)}G`
                      ) : Number.isFinite(nextCost) ? (
                        <span className="text-slate-500">{formatNumber(nextCost)} G</span>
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
        <div className="space-y-3">
          <h3 className="font-semibold">{t.relics}</h3>
          <ul className="space-y-2">
            {RELICS.filter((r) => r.shardCost !== undefined).map((relic) => (
              <Row
                key={relic.id}
                title={`${relic.name[language]} [${RARITY_ICON[relic.rarity]} ${t.rarity[relic.rarity]}] ${t.level}${hero.relicLevels[relic.id] ?? 0}`}
                body={relic.description[language]}
              >
                {unlockButton(false, false, relic.shardCost!, (h) => unlockRelic(h, relic.id))}
              </Row>
            ))}
          </ul>
          <h3 className="font-semibold">{t.classes}</h3>
          <ul className="space-y-2">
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
          <h3 className="font-semibold">{t.skills}</h3>
          <ul className="space-y-2">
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
      <Button className="mt-4" onClick={onClose}>
        {t.close}
      </Button>
    </Modal>
  );
}
