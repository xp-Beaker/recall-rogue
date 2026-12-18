import { useEffect, useRef, useState } from 'react';
import { AccessibilityDrawer } from './components/AccessibilityDrawer';
import { BottomNav } from './components/BottomNav';
import { ChestOpenModal } from './components/ChestReward';
import { DecksView } from './components/DecksView';
import { DeepSiegeView } from './components/DeepSiegeView';
import { FlashcardRushView } from './components/FlashcardRushView';
import { ForgeView } from './components/ForgeModal';
import { Header, type Tab } from './components/Header';
import { HomeView } from './components/HomeView';
import { StatsView } from './components/StatsView';
import { FocusLockModal, PomodoroBar, PomodoroModal } from './components/WellbeingBanner';
import { localizeStarterContent } from './data/starterDecks';
import { playSound, setMuted } from './engine/audio';
import { applyBattleEvents } from './engine/progression';
import {
  createPomodoro,
  isFocusLocked,
  resetPomodoro,
  setPomodoroPreset,
  switchPomodoroPhase,
  tickPomodoro,
  togglePomodoro,
} from './engine/wellbeing';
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
  const [activeRuns, setActiveRuns] = useState<{ rush: boolean; siege: boolean }>({ rush: false, siege: false });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pomodoroOpen, setPomodoroOpen] = useState(false);
  const [pomodoro, setPomodoro] = useState(() => createPomodoro());
  const [chestOpen, setChestOpen] = useState(false);
  // 集中タイム中に止められた移動。タイマーを止めたら実行する
  const [blocked, setBlocked] = useState<(() => void) | null>(null);
  const { hero, language, accessibility } = data;
  const focusing = pomodoro.running && pomodoro.phase === 'focus';
  const t = messages[language];

  useEffect(() => {
    if (!pomodoro.running) return;
    let last = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const dt = now - last;
      last = now;
      setPomodoro((prev) => {
        const next = tickPomodoro(prev, dt);
        if (next.finishedPhase && !prev.finishedPhase) playSound('levelUp');
        return next;
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [pomodoro.running]);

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
  // 勉強以外の画面を開いたまま集中を始めたら、ホームへ戻す
  useEffect(() => {
    if (focusing) setTab((current) => (isFocusLocked(pomodoro, current) ? 'home' : current));
    else setBlocked(null);
  }, [focusing]);

  const guard = (dest: Tab, go: () => void) => {
    if (isFocusLocked(pomodoro, dest)) setBlocked(() => go);
    else go();
  };
  const moveTo = (next: Tab, start: boolean) => {
    setAutoStart(start);
    if (next === 'rush' || next === 'siege') {
      setActiveRuns((r) => (r[next] ? r : { ...r, [next]: true }));
    }
    setTab(next);
  };
  const openTab = (next: Tab, start = false) => guard(next, () => moveTo(next, start));
  const closeRun = (mode: 'rush' | 'siege', dest: Tab) =>
    guard(dest, () => {
      setActiveRuns((r) => ({ ...r, [mode]: false }));
      setTab(dest);
    });
  // 復元したデータに切り替える。APIキーはこの端末のものを残す
  const restore = (next: AppStorage) => {
    level.current = next.hero.level;
    setDeckId('all');
    setData((d) => localizeStarterContent({ ...next, apiKey: d.apiKey }, next.language));
  };
  // 戦闘の上に別の画面を開いている間は止める
  const covered = drawerOpen || pomodoroOpen || chestOpen || blocked !== null;
  const battleProps = {
    t,
    data,
    // 削除したデッキが選ばれたままにならないようにする
    deckId: data.decks.some((d) => d.id === deckId) ? deckId : 'all',
    autoStart,
    onOpenChests: () => setChestOpen(true),
    onEvents,
    onForge: () => openTab('forge'),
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
        pomodoro={pomodoro}
        onPomodoro={() => setPomodoroOpen(true)}
      />
      {/* 下部にボトムナビ＋セーフエリア分の余白を取り、最後のボタンや説明が隠れないようにする */}
      {/* 戦闘中はPCで横に広げ、アリーナと問題を左右に並べる（BattleLayout） */}
      <main
        className={`mx-auto max-w-3xl space-y-3 p-3 pb-24 sm:space-y-4 sm:p-4 md:pb-8 ${tab === 'rush' || tab === 'siege' ? 'lg:max-w-7xl' : ''}`}
      >
      {saveFailed && (
        <p role="alert" className="rounded border border-danger p-3 text-danger">
          ⚠ {t.saveFailed}
        </p>
      )}
      <PomodoroBar
        t={t}
        state={pomodoro}
        onToggle={() => setPomodoro(togglePomodoro)}
        onDismiss={() => setPomodoro((s) => ({ ...s, finishedPhase: null }))}
      />

      {tab === 'home' && (
        <HomeView
          t={t}
          data={data}
          deckId={battleProps.deckId}
          activeRush={activeRuns.rush}
          activeSiege={activeRuns.siege}
          onDeck={setDeckId}
          onStart={(mode) => openTab(mode, true)}
          onOpenChests={() => setChestOpen(true)}
        />
      )}
      {tab === 'forge' && <ForgeView t={t} language={language} hero={hero} onChange={updateHero} />}
      {activeRuns.rush && (
        <div hidden={tab !== 'rush'}>
          <FlashcardRushView
            {...battleProps}
            suspended={covered || tab !== 'rush'}
            onForge={() => closeRun('rush', 'forge')}
            onRest={() => closeRun('rush', 'home')}
            onStage={(s) => updateHero((h) => ({ ...h, selectedRushStage: s }))}
          />
        </div>
      )}
      {activeRuns.siege && (
        <div hidden={tab !== 'siege'}>
          <DeepSiegeView
            {...battleProps}
            suspended={covered || tab !== 'siege'}
            onForge={() => closeRun('siege', 'forge')}
            onRest={() => closeRun('siege', 'home')}
            onStage={(s) => updateHero((h) => ({ ...h, selectedSiegeStage: s }))}
            onTimerSpeed={(speed) => updateSettings({ siegeTimerSpeed: speed })}
          />
        </div>
      )}
      {tab === 'decks' && <DecksView t={t} data={data} onData={setData} onRestore={restore} />}
      {tab === 'stats' && <StatsView t={t} data={data} />}

      {pomodoroOpen && (
        <PomodoroModal
          t={t}
          state={pomodoro}
          onToggle={() => setPomodoro(togglePomodoro)}
          onReset={() => setPomodoro(resetPomodoro)}
          onPhase={(phase) => setPomodoro((s) => switchPomodoroPhase(s, phase))}
          onPreset={(preset) => setPomodoro((s) => setPomodoroPreset(s, preset))}
          onClose={() => setPomodoroOpen(false)}
        />
      )}
      {chestOpen && (
        <ChestOpenModal
          t={t}
          language={language}
          hero={hero}
          onChange={updateHero}
          onClose={() => setChestOpen(false)}
        />
      )}
      {blocked && focusing && (
        <FocusLockModal
          t={t}
          remainingMs={pomodoro.remainingMs}
          onStop={() => {
            setPomodoro(togglePomodoro);
            setBlocked(null);
            blocked();
          }}
          onClose={() => setBlocked(null)}
        />
      )}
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
      </main>
      <BottomNav t={t} tab={tab} onTab={(next) => openTab(next)} />
    </div>
  );
}
