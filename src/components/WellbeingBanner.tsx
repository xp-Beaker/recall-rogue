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

export function PomodoroBar({
  t,
  state,
  onToggle,
  onOpen,
  onDismiss,
}: {
  t: Messages;
  state: PomodoroState;
  onToggle: () => void;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const fullMs = (state.phase === 'focus' ? state.focusMin : state.breakMin) * 60_000;
  const active = state.running || state.remainingMs < fullMs || state.finishedPhase !== null;
  if (!active) return null;

  if (state.finishedPhase) {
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

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-line-strong bg-surface/95 px-3 py-1.5 tabular-nums">
      <button type="button" onClick={onOpen} className="flex min-w-0 items-center gap-2 text-left">
        <Timer aria-hidden className={`size-5 shrink-0 ${state.phase === 'focus' ? 'text-gold' : 'text-ok'}`} />
        <span className="font-bold">{state.phase === 'focus' ? t.pomodoro.focus : t.pomodoro.break}</span>
        <span className="text-lg font-bold">{formatTimer(state.remainingMs)}</span>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        <Button
          onClick={onToggle}
          aria-label={state.running ? t.pomodoro.pause : t.pomodoro.start}
          className="min-w-11 px-2"
        >
          {state.running ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
        </Button>
        <Button onClick={onOpen} className="px-3 text-sm">
          {t.pomodoro.title}
        </Button>
      </div>
    </div>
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
