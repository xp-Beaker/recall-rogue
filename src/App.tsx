import { useEffect, useRef, useState } from 'react';
import { AccessibilityDrawer } from './components/AccessibilityDrawer';
import { BottomNav } from './components/BottomNav';
import { DecksView } from './components/DecksView';
import { DeepSiegeView } from './components/DeepSiegeView';
import { FlashcardRushView } from './components/FlashcardRushView';
import { ForgeModal } from './components/ForgeModal';
import { Header, type Tab } from './components/Header';
import { HomeView } from './components/HomeView';
import { StatsView } from './components/StatsView';
import { WellbeingBanner } from './components/WellbeingBanner';
import { localizeStarterContent } from './data/starterDecks';
import { playSound, setMuted } from './engine/audio';
import { applyBattleEvents, applyUpgrade } from './engine/progression';
import { detectLanguage, messages } from './i18n';
import { loadStorage, readSavedLanguage, saveStorage } from './storage/persistence';
import type { BattleEvent } from './types/battle';
import type { HeroState } from './types/game';
import type { AccessibilitySettings, AppStorage, Language } from './types/settings';

// プライベートモードなどではlocalStorageへの参照自体が例外になる
function getStore(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function initialData(): AppStorage {
  const store = getStore();
  const language = detectLanguage(window.location.search, readSavedLanguage(store), navigator.language);
  const data = loadStorage(store, {
    now: new Date(),
    language,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });
  return localizeStarterContent({ ...data, language }, language);
}

export default function App() {
  const [data, setData] = useState(initialData);
  const [saveFailed, setSaveFailed] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [deckId, setDeckId] = useState('all');
  const [autoStart, setAutoStart] = useState(false);
  const [forgeOpen, setForgeOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { hero, language, accessibility } = data;
  const t = messages[language];

  useEffect(() => {
    const root = document.documentElement;
    // テーマ（dark|light）と高コントラストは別の属性で持ち、高コントラストが常に優先される
    root.dataset.theme = accessibility.theme;
    if (accessibility.highContrast) root.dataset.contrast = 'high';
    else delete root.dataset.contrast;
    if (accessibility.dyslexiaFont) root.dataset.font = 'readable';
    else delete root.dataset.font;
    root.style.fontSize = `${accessibility.fontScale * 100}%`;
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }, [accessibility.theme, accessibility.highContrast, accessibility.dyslexiaFont, accessibility.fontScale]);

  useEffect(() => {
    document.documentElement.lang = language;
    setSaveFailed(!saveStorage(getStore(), data));
  }, [data, language]);

  setMuted(accessibility.muted);

  const level = useRef(hero.level);
  useEffect(() => {
    if (hero.level > level.current) playSound('levelUp');
    level.current = hero.level;
  }, [hero.level]);

  const updateHero = (update: (h: HeroState) => HeroState) => setData((d) => ({ ...d, hero: update(d.hero) }));
  const updateSettings = (patch: Partial<AccessibilitySettings>) =>
    setData((d) => ({ ...d, accessibility: { ...d.accessibility, ...patch } }));
  const changeLanguage = (next: Language) =>
    setData((d) => localizeStarterContent({ ...d, language: next }, next));
  const onEvents = (events: BattleEvent[]) => {
    const now = new Date();
    setData((d) => applyBattleEvents(d, events, now));
  };
  const openTab = (next: Tab, start = false) => {
    setAutoStart(start);
    setTab(next);
  };
  // 復元したデータに切り替える。APIキーはこの端末のものを残す
  const restore = (next: AppStorage) => {
    level.current = next.hero.level;
    setDeckId('all');
    setData((d) => localizeStarterContent({ ...next, apiKey: d.apiKey }, next.language));
  };
  const battleProps = {
    t,
    data,
    // 削除したデッキが選ばれたままにならないようにする
    deckId: data.decks.some((d) => d.id === deckId) ? deckId : 'all',
    suspended: drawerOpen,
    autoStart,
    onEvents,
    onForge: () => setForgeOpen(true),
    onRest: () => openTab('home'),
  };

  return (
    <div className={`min-h-svh ${accessibility.reducedMotion ? 'reduce-motion' : ''}`}>
      <Header
        t={t}
        hero={hero}
        language={language}
        muted={accessibility.muted}
        theme={accessibility.theme}
        tab={tab}
        onTab={(next) => openTab(next)}
        onLanguage={changeLanguage}
        onToggleMute={() => updateSettings({ muted: !accessibility.muted })}
        onToggleTheme={() => updateSettings({ theme: accessibility.theme === 'dark' ? 'light' : 'dark' })}
        onAccessibility={() => setDrawerOpen(true)}
      />
      {/* 下部にボトムナビ＋セーフエリア分の余白を取り、最後のボタンや説明が隠れないようにする */}
      <main className="mx-auto max-w-3xl space-y-4 p-4 pb-24 md:pb-8">
      {saveFailed && (
        <p role="alert" className="rounded border border-danger p-3 text-danger">
          ⚠ {t.saveFailed}
        </p>
      )}

      {tab === 'home' && (
        <HomeView
          t={t}
          data={data}
          deckId={battleProps.deckId}
          onDeck={setDeckId}
          onStart={(mode) => openTab(mode, true)}
          onForge={() => setForgeOpen(true)}
        />
      )}
      {tab === 'rush' && (
        <FlashcardRushView {...battleProps} onStage={(s) => updateHero((h) => ({ ...h, selectedRushStage: s }))} />
      )}
      {tab === 'siege' && (
        <DeepSiegeView
          {...battleProps}
          onStage={(s) => updateHero((h) => ({ ...h, selectedSiegeStage: s }))}
          onUpgrade={(id) => updateHero((h) => applyUpgrade(h, id))}
          onTimerSpeed={(speed) => updateSettings({ siegeTimerSpeed: speed })}
        />
      )}
      {tab === 'decks' && <DecksView t={t} data={data} onData={setData} onRestore={restore} />}
      {tab === 'stats' && <StatsView t={t} data={data} />}

      <WellbeingBanner t={t} />
      {drawerOpen && (
        <AccessibilityDrawer
          t={t}
          language={language}
          settings={accessibility}
          onChange={updateSettings}
          onLanguage={changeLanguage}
          onClose={() => setDrawerOpen(false)}
        />
      )}

      {forgeOpen && (
        <ForgeModal
          t={t}
          language={language}
          hero={hero}
          onChange={updateHero}
          onClose={() => setForgeOpen(false)}
        />
      )}
      </main>
      <BottomNav t={t} tab={tab} onTab={(next) => openTab(next)} />
    </div>
  );
}
