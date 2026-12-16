import { RELICS } from '../data/relics';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { Language } from '../types/settings';
import { ChestSprite } from './BattleSprites';
import { RarityBadge, rarityClass } from './ui';

export function ChestReward({
  t,
  language,
  drops,
  relicLevels,
  gold,
}: {
  t: Messages;
  language: Language;
  drops: string[];
  relicLevels: Record<string, number>;
  gold: number;
}) {
  return (
    <div className="rpg-panel space-y-3 rounded-lg p-5 text-center">
      <p className="tabular-nums text-gold">
        {t.goldGained} +{formatNumber(gold)}
      </p>
      {drops.length > 0 && (
        <>
          <p className="font-bold">{t.chest}</p>
          <ChestSprite />
          <ul className="space-y-3">
            {drops.map((id, i) => {
              const relic = RELICS.find((r) => r.id === id)!;
              return (
                <li
                  key={i}
                  className={`rarity-card ${rarityClass(relic.rarity)} anim-reveal space-y-1 rounded-lg p-3`}
                  style={{ animationDelay: `${0.15 + i * 0.12}s` }}
                >
                  <RarityBadge rarity={relic.rarity} label={t.rarity[relic.rarity]} />
                  <p className="font-bold">
                    {relic.name[language]} {t.level}
                    {relicLevels[id]}
                  </p>
                  <p className="text-fg-muted">{relic.description[language]}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
