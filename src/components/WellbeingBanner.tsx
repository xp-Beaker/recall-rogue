import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import {
  formatTimer,
  POMODORO_PRESETS,
  type PomodoroPhase,
  type PomodoroPreset,
  type PomodoroState,
} from '../engine/wellbeing';
import type { Messages } from '../i18n';
import { Bar, Button, Modal } from './ui';

// 残り時間はヘッダーに出すので、ここは区切りの知らせだけ
export function PomodoroBar({
  t,
  state,
  onToggle,
  onDismiss,
}: {
  t: Messages;
  state: PomodoroState;
  onToggle: () => void;
  onDismiss: () => void;
}) {
  if (!state.finishedPhase) return null;
  const msg = state.finishedPhase === 'focus' ? t.pomodoro.focusDone : t.pomodoro.breakDone;
  return (
    <div role="status" className="rpg-panel flex flex-wrap items-center justify-between gap-2 p-3">
      <p className="font-bold">
        <Timer aria-hidden className="mr-1.5 inline size-5 text-gold" />
        {msg}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button primary onClick={onToggle}>
          {t.pomodoro.startNext}
        </Button>
        <Button onClick={onDismiss}>{t.pomodoro.dismiss}</Button>
      </div>
    </div>
  );
}

export function FocusLockModal({
  t,
  remainingMs,
  onStop,
  onClose,
}: {
  t: Messages;
  remainingMs: number;
  onStop: () => void;
  onClose: () => void;
}) {
  return (
    <Modal variant="center" title={t.focusLock.title} onClose={onClose}>
      <p className="tabular-nums">{t.focusLock.body(formatTimer(remainingMs))}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button primary onClick={onClose}>
          {t.focusLock.keep}
        </Button>
        <Button onClick={onStop}>{t.focusLock.stop}</Button>
      </div>
    </Modal>
  );
}

export function PomodoroModal({
  t,
  state,
  onToggle,
  onReset,
  onPhase,
  onPreset,
  onClose,
}: {
  t: Messages;
  state: PomodoroState;
  onToggle: () => void;
  onReset: () => void;
  onPhase: (phase: PomodoroPhase) => void;
  onPreset: (preset: PomodoroPreset) => void;
  onClose: () => void;
}) {
  const totalMs = (state.phase === 'focus' ? state.focusMin : state.breakMin) * 60_000;
  const elapsedMs = Math.max(0, totalMs - state.remainingMs);

  return (
    <Modal title={t.pomodoro.title} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2" role="group" aria-label={t.pomodoro.title}>
          <Button aria-pressed={state.phase === 'focus'} onClick={() => onPhase('focus')}>
            {t.pomodoro.focus} ({state.focusMin}m)
          </Button>
          <Button aria-pressed={state.phase === 'break'} onClick={() => onPhase('break')}>
            {t.pomodoro.break} ({state.breakMin}m)
          </Button>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-surface-raised/60 p-4 text-center tabular-nums">
          <p className="text-sm text-fg-muted">
            {state.phase === 'focus' ? t.pomodoro.focus : t.pomodoro.break}
          </p>
          <p className="text-4xl font-bold tracking-wider text-gold">{formatTimer(state.remainingMs)}</p>
          <Bar
            value={elapsedMs}
            max={totalMs}
            label={t.pomodoro.title}
            color={state.phase === 'focus' ? 'bg-gold' : 'bg-ok'}
          />
          {state.completedCycles > 0 && (
            <p className="text-sm text-fg-muted">
              {t.pomodoro.cycles}: {state.completedCycles}
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button primary onClick={onToggle}>
            {state.running ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
            {state.running ? t.pomodoro.pause : t.pomodoro.start}
          </Button>
          <Button onClick={onReset}>
            <RotateCcw aria-hidden className="size-4" />
            {t.pomodoro.reset}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {POMODORO_PRESETS.map((p) => (
            <Button
              key={`${p.focusMin}-${p.breakMin}`}
              aria-pressed={state.focusMin === p.focusMin && state.breakMin === p.breakMin}
              onClick={() => onPreset(p)}
              className="flex-1"
            >
              {p.focusMin} / {p.breakMin} min
            </Button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
