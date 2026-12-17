import { useState } from 'react';
import { RELICS } from '../data/relics';
import { playSound } from '../engine/audio';
import { openChests } from '../engine/progression';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import type { HeroState } from '../types/game';
import type { Language } from '../types/settings';
import { ChestSprite } from './BattleSprites';
import { Button, Modal, RarityBadge, rarityClass } from './ui';

// 戦闘結果。宝箱はここでは開けず、後で開ける
export function ChestReward({ t, chests, gold }: { t: Messages; chests: number; gold: number }) {
  return (
    <div className="rpg-panel space-y-2 rounded-lg p-5 text-center">
      <p className="tabular-nums text-gold">
        {t.goldGained} +{formatNumber(gold)}
      </p>
      {chests > 0 && (
        <>
          <ChestSprite />
          <p className="font-bold">{t.chestEarned(chests)}</p>
        </>
      )}
    </div>
  );
}

interface Opened {
  seq: number; // 開封アニメをやり直すためのキー
  drops: [id: string, times: number][];
}

export function ChestOpenModal({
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
  const [opened, setOpened] = useState<Opened | null>(null);
  const open = (count: number) => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const { relicIds } = openChests(hero, count, seed);
    if (relicIds.length === 0) return;
    onChange((h) => openChests(h, count, seed).hero);
    const drops = new Map<string, number>();
    for (const id of relicIds) drops.set(id, (drops.get(id) ?? 0) + 1);
    setOpened((prev) => ({ seq: (prev?.seq ?? 0) + 1, drops: [...drops] }));
    playSound('chest');
  };

  return (
    <Modal variant="center" title={t.chest} onClose={onClose}>
      <div className="space-y-3 text-center">
        <p className="font-bold tabular-nums">{t.openChests(hero.unopenedChests)}</p>
        {opened && (
          <div key={opened.seq} className="space-y-3">
            <ChestSprite />
            <ul className="space-y-3" aria-live="polite">
              {opened.drops.map(([id, times], i) => {
                const relic = RELICS.find((r) => r.id === id)!;
                return (
                  <li
                    key={id}
                    className={`rarity-card ${rarityClass(relic.rarity)} anim-reveal space-y-1 rounded-lg p-3`}
                    style={{ animationDelay: `${0.15 + i * 0.12}s` }}
                  >
                    <RarityBadge rarity={relic.rarity} label={t.rarity[relic.rarity]} />
                    <p className="font-bold">
                      {relic.name[language]} {t.level}
                      {hero.relicLevels[id]}
                      {times > 1 && ` ×${times}`}
                    </p>
                    <p className="text-fg-muted">{relic.description[language]}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button primary disabled={hero.unopenedChests === 0} onClick={() => open(1)}>
            {t.openOne}
          </Button>
          <Button disabled={hero.unopenedChests === 0} onClick={() => open(hero.unopenedChests)}>
            {t.openAll(hero.unopenedChests)}
          </Button>
          <Button onClick={onClose}>{t.close}</Button>
        </div>
      </div>
    </Modal>
  );
}
