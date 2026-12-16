import { BarChart3, BookOpen, Home, Layers, Swords, type LucideIcon } from 'lucide-react';
import type { Messages } from '../i18n';
import { TABS, type Tab } from './Header';

const ICONS: Record<Tab, LucideIcon> = {
  home: Home,
  rush: Layers,
  siege: Swords,
  decks: BookOpen,
  stats: BarChart3,
};

// スマホ（md未満）の主要ナビ。親指が届く画面下部に1行5等分で固定する。
// 現在地は色に加えて、上部のバー・太字ラベル・塗りつぶしアイコンで示す
export function BottomNav({ t, tab, onTab }: { t: Messages; tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <nav aria-label={t.primaryNav} className="bottom-nav fixed inset-x-0 bottom-0 md:hidden">
      <ul className="grid grid-cols-5 gap-0.5 px-1 py-1">
        {TABS.map((id) => {
          const Icon = ICONS[id];
          const active = tab === id;
          return (
            <li key={id} className="min-w-0">
              <button
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={t.tabs[id]}
                onClick={() => onTab(id)}
                className={`nav-tab flex min-h-12 w-full flex-col items-center justify-center gap-0.5 px-0 py-0 leading-none ${
                  active ? 'font-bold' : ''
                }`}
              >
                <Icon aria-hidden className={`size-5 ${active ? 'fill-current/25' : ''}`} strokeWidth={active ? 2.5 : 2} />
                <span className="max-w-full truncate text-sm">{t.tabsShort[id]}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
