import { useCallback, useEffect, useRef, useState } from 'react';
import type { BattleEvent, BattleFx } from '../types/battle';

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

  return [state, dispatch];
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
