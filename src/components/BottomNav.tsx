import { BarChart3, BookOpen, Hammer, Home, type LucideIcon } from 'lucide-react';
import type { Messages } from '../i18n';
import type { Tab } from './Header';

interface NavItem {
  id: 'home' | 'forge' | 'decks' | 'stats';
  icon: LucideIcon;
  label: string;
  short: string;
  active: boolean;
}

// スマホ（md未満）の主要ナビ。親指が届く画面下部に1行4等分で固定する。
// 戦闘中（rush / siege）はホーム側をアクティブ扱いにする
export function BottomNav({ t, tab, onTab }: { t: Messages; tab: Tab; onTab: (tab: Tab) => void }) {
  const items: NavItem[] = [
    {
      id: 'home',
      icon: Home,
      label: t.tabs.home,
      short: t.tabsShort.home,
      active: tab === 'home' || tab === 'rush' || tab === 'siege',
    },
    {
      id: 'forge',
      icon: Hammer,
      label: t.forge,
      short: t.forge,
      active: tab === 'forge',
    },
    {
      id: 'decks',
      icon: BookOpen,
      label: t.tabs.decks,
      short: t.tabsShort.decks,
      active: tab === 'decks',
    },
    {
      id: 'stats',
      icon: BarChart3,
      label: t.tabs.stats,
      short: t.tabsShort.stats,
      active: tab === 'stats',
    },
  ];

  return (
    <nav aria-label={t.primaryNav} className="bottom-nav fixed inset-x-0 bottom-0 md:hidden">
      <ul className="grid grid-cols-4 gap-0.5 px-1 py-1">
        {items.map(({ id, icon: Icon, label, short, active }) => (
          <li key={id} className="min-w-0">
            <button
              type="button"
              aria-current={active ? 'page' : undefined}
              aria-label={label}
              onClick={() => onTab(id)}
              className={`nav-tab flex min-h-12 w-full flex-col items-center justify-center gap-0.5 px-0 py-0 leading-none ${
                active ? 'font-bold' : ''
              }`}
            >
              <Icon aria-hidden className={`size-5 ${active ? 'fill-current/25' : ''}`} strokeWidth={active ? 2.5 : 2} />
              <span className="max-w-full truncate text-sm">{short}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
