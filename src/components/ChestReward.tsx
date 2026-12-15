import { RARITY_ICON, RELICS } from '../data/relics';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { Language } from '../types/settings';
import { ChestSprite } from './BattleSprites';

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
    <div className="space-y-2 text-center">
      <p>
        {t.goldGained} +{formatNumber(gold)}
      </p>
      {drops.length > 0 && (
        <>
          <p className="font-semibold">{t.chest}</p>
          <ChestSprite />
          <ul className="space-y-1">
            {drops.map((id, i) => {
              const relic = RELICS.find((r) => r.id === id)!;
              return (
                <li key={i} className="rounded border border-amber-700 p-2 text-sm">
                  <p className="font-medium">
                    {RARITY_ICON[relic.rarity]} {relic.name[language]} [{t.rarity[relic.rarity]}] {t.level}
                    {relicLevels[id]}
                  </p>
                  <p className="text-slate-400">{relic.description[language]}</p>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
