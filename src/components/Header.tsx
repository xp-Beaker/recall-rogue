import {
  Accessibility,
  Coins,
  Heart,
  Languages,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Star,
  Sun,
  Sword,
  User,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import { getHeroStats } from '../engine/heroStats';
import { formatNumber } from '../engine/scaling';
import type { Messages } from '../i18n';
import { DAILY_SHARD_CAP } from '../storage/persistence';
import type { HeroState } from '../types/game';
import type { Language, Theme } from '../types/settings';
import { CoinIcon } from './BattleSprites';
import { Button } from './ui';

// ステータスのピル。役割ごとのアイコン＋名前＋tabular-numsの数値
function Pill({
  icon: Icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <li className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-2 border-line bg-surface-raised px-3 py-0.5 shadow-[inset_0_2px_4px_rgb(0_0_0/0.3)] tabular-nums">
      <Icon aria-hidden className={`size-5 shrink-0 ${tone}`} />
      <span className="text-fg-muted">{label}</span>
      <b className="text-fg">{value}</b>
      {sub && <span className="text-sm text-fg-muted">{sub}</span>}
    </li>
  );
}

export const TABS =['home', 'rush', 'siege', 'decks', 'stats'] as const;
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
    <header>
      {/* スマホ（md未満）: 高さ56pxの1行。左にアプリ名とLv、右に通貨2つと設定の歯車だけ。言語・テーマ・音量・アクセシビリティは設定シートへ */}
      <div className="app-header sticky top-0 md:hidden">
        <div className="app-header-bar mx-auto flex h-14 max-w-3xl items-center gap-1.5 px-2.5">
          <h1 className="flex min-w-0 flex-1 items-center gap-1 whitespace-nowrap">
            <span className="brand truncate text-lg">{t.appName}</span>
            <button
              type="button"
              onClick={() => onTab('stats')}
              aria-label={`${t.heroName} ${t.level}${hero.level} (${t.tabsShort.stats})`}
              title={`${t.heroName} ${t.level}${hero.level} (XP ${formatNumber(hero.xp)}/${formatNumber(hero.xpToNext)})`}
              className="lv-ribbon inline-flex shrink-0 cursor-pointer items-center gap-0.5 tabular-nums hover:brightness-110"
            >
              <User aria-hidden className="size-3.5" />
              {t.level}
              {hero.level}
            </button>
          </h1>
          <ul className="flex shrink-0 items-center gap-1.5 text-sm tabular-nums" aria-label={t.stats.hero}>
            <li className="inline-flex items-center gap-1" aria-label={`${t.gold} ${formatNumber(hero.gold)}`}>
              <CoinIcon />
              <b aria-hidden className="text-gold">{formatNumber(hero.gold)}</b>
            </li>
            <li className="inline-flex items-center gap-1" aria-label={`${t.shards} ${hero.insightShards}`}>
              <Sparkles aria-hidden className="size-4 text-shard" />
              <b aria-hidden className="text-shard">{hero.insightShards}</b>
            </li>
          </ul>
          <Button onClick={onAccessibility} aria-label={t.settings} title={t.settings} className="size-11 shrink-0 px-0">
            <Settings aria-hidden className="size-5" />
          </Button>
        </div>
      </div>

      {/* タブレット・PC（md以上）: 従来のフルHUD・切替ボタン・上部ナビ */}
      <div className="mx-auto hidden max-w-3xl space-y-3 px-4 pt-4 md:block">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="flex items-center gap-2">
          <span className="brand text-2xl">{t.appName}</span>
          <button
            type="button"
            onClick={() => onTab('stats')}
            aria-label={`${t.heroName} ${t.level}${hero.level} (${t.tabs.stats})`}
            title={`${t.heroName} ${t.level}${hero.level} (XP ${formatNumber(hero.xp)}/${formatNumber(hero.xpToNext)})`}
            className="lv-ribbon inline-flex cursor-pointer items-center gap-1 tabular-nums hover:brightness-110"
          >
            <User aria-hidden className="size-4" />
            {t.level}
            {hero.level}
          </button>
        </h1>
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
      <ul className="flex flex-wrap gap-2" aria-label={t.stats.hero}>
        <Pill icon={Star} tone="text-accent-text" label={t.level} value={hero.level} />
        <Pill icon={Heart} tone="text-danger" label={t.hp} value={formatNumber(stats.maxHp)} />
        <Pill icon={Sword} tone="text-accent-text" label={t.atk} value={formatNumber(stats.atk)} />
        <Pill icon={Shield} tone="text-ok" label={t.def} value={formatNumber(stats.def)} />
        <Pill icon={Coins} tone="text-gold" label={t.gold} value={formatNumber(hero.gold)} />
        <Pill
          icon={Sparkles}
          tone="text-shard"
          label={t.shards}
          value={hero.insightShards}
          sub={`${hero.dailyShardsEarned}/${DAILY_SHARD_CAP}・${t.reserveShort} ${hero.reserveShards}`}
        />
      </ul>
      <nav className="flex flex-wrap gap-2">
        {TABS.map((id) => (
          <Button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>
            {t.tabs[id]}
          </Button>
        ))}
      </nav>
      </div>
    </header>
  );
}
