import { Accessibility, Languages, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { getHeroStats } from '../engine/heroStats';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { HeroState } from '../types/game';
import type { Language, Theme } from '../types/settings';
import { Button } from './ui';

export const TABS = ['home', 'rush', 'siege', 'decks', 'stats'] as const;
export type Tab = (typeof TABS)[number];

export function Header({
  t,
  hero,
  language,
  muted,
  theme,
  tab,
  onTab,
  onLanguage,
  onToggleMute,
  onToggleTheme,
  onAccessibility,
}: {
  t: Messages;
  hero: HeroState;
  language: Language;
  muted: boolean;
  theme: Theme;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onLanguage: (language: Language) => void;
  onToggleMute: () => void;
  onToggleTheme: () => void;
  onAccessibility: () => void;
}) {
  const stats = getHeroStats(hero);
  const themeLabel = theme === 'dark' ? t.a11y.switchToLight : t.a11y.switchToDark;
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold">{t.appName}</h1>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.languageSwitch}>
          <Languages aria-hidden className="size-5 text-fg-muted" />
          {(['en', 'ja'] as const).map((code) => (
            <Button key={code} aria-pressed={language === code} onClick={() => onLanguage(code)} className="min-w-11 uppercase">
              {code}
            </Button>
          ))}
          <Button onClick={onToggleTheme} aria-label={themeLabel} title={themeLabel} className="min-w-11 px-2">
            <ThemeIcon aria-hidden className="size-5" />
          </Button>
          <Button onClick={onAccessibility} aria-label={t.a11y.title} title={t.a11y.title} className="min-w-11 px-2">
            <Accessibility aria-hidden className="size-5" />
          </Button>
          <Button
            onClick={onToggleMute}
            aria-label={muted ? t.unmute : t.mute}
            title={muted ? t.unmute : t.mute}
            className="min-w-11 px-2"
          >
            {muted ? <VolumeX aria-hidden className="size-5" /> : <Volume2 aria-hidden className="size-5" />}
          </Button>
        </div>
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-fg-muted tabular-nums">
        <span>
          {t.level}
          {hero.level}
        </span>
        <span>
          {t.hp} {formatNumber(stats.maxHp)}
        </span>
        <span>
          {t.atk} {formatNumber(stats.atk)}
        </span>
        <span>
          {t.def} {formatNumber(stats.def)}
        </span>
        <span className="text-gold">
          {t.gold} {formatNumber(hero.gold)}
        </span>
        <span className="text-shard">
          {t.shards} {hero.insightShards}
          {language === 'ja' ? '（' : ' ('}
          {hero.dailyShardsEarned}/{DAILY_SHARD_CAP}・{t.reserveShort} {hero.reserveShards}
          {language === 'ja' ? '）' : ')'}
        </span>
      </p>
      <nav className="flex flex-wrap gap-2">
        {TABS.map((id) => (
          <Button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>
            {t.tabs[id]}
          </Button>
        ))}
      </nav>
    </header>
  );
}
