import { useCallback, useEffect, useRef, useState } from 'react';
import { speak, stopSpeaking } from '../engine/tts';
import type { BattleEvent, BattleFx } from '../types/battle';
import type { AccessibilitySettings, Language } from '../types/settings';

interface BattleLike {
  events: BattleEvent[];
  fx: BattleFx[];
  paused: boolean;
}

// reducerをイベントハンドラ側で1回だけ実行し、出来事を二重に反映しないようにする
export function useBattle<S extends BattleLike, A>(
  init: () => S,
  reducer: (state: S, action: A) => S,
  onStep: (next: S) => void,
  tick: (dt: number) => A,
  togglePause: A,
  suspended: boolean, // 戦闘の上に別の画面を開いている間はtrue
): [S, (action: A) => void] {
  const [state, setState] = useState(init);
  const ref = useRef(state);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  const dispatch = useCallback(
    (action: A) => {
      const next = reducer(ref.current, action);
      if (next === ref.current) return;
      ref.current = next;
      setState(next);
      stepRef.current(next);
    },
    [reducer],
  );

  const tickRef = useRef(tick);
  tickRef.current = tick;
  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      dispatch(tickRef.current(Math.min(250, now - last)));
      last = now;
    }, 100);
    return () => window.clearInterval(timer);
  }, [dispatch]);

  // タブを離れたら一時停止する
  const pauseRef = useRef(togglePause);
  pauseRef.current = togglePause;
  useEffect(() => {
    const onHide = () => {
      if (document.hidden && !ref.current.paused) dispatch(pauseRef.current);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [dispatch]);

  // 別の画面の裏で戦闘が進まないようにする
  useEffect(() => {
    if (suspended && !ref.current.paused) dispatch(pauseRef.current);
  }, [suspended, dispatch]);

  return [state, dispatch];
}

// 問題と解答の自動読み上げ。戻り値は今見えている内容を読み直す関数
export function useReadAloud({
  question,
  answer,
  turn,
  settings,
  language,
}: {
  question: string; // 空のときは読み上げを止める
  answer: string; // 解答を表示するまで空
  turn: number;
  settings: AccessibilitySettings;
  language: Language;
}): () => void {
  const latest = useRef({ settings, language });
  latest.current = { settings, language };
  const say = (text: string) => speak(text, latest.current.language, latest.current.settings.ttsRate);
  const auto = settings.ttsEnabled;

  useEffect(() => {
    if (!question) stopSpeaking();
    else if (auto) say(question);
  }, [question, turn, auto]);
  useEffect(() => {
    if (answer && auto) say(answer);
  }, [answer, auto]);
  useEffect(() => stopSpeaking, []);

  return () => say([question, answer].filter(Boolean).join('. '));
}

// handlerがtrueを返したキーは、ブラウザの既定動作を止める
export function useShortcuts(handler: (key: string) => boolean) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('input, textarea, select, dialog')) return;
      // ボタンにフォーカスがあるときのSpaceは、そのボタンを押す操作にする
      if (e.key === ' ' && target?.closest('button, summary')) return;
      if (ref.current(e.key.toLowerCase())) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
