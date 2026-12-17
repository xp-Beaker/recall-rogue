export type PomodoroPhase = 'focus' | 'break';

export interface PomodoroPreset {
  focusMin: number;
  breakMin: number;
}

export const POMODORO_PRESETS: readonly PomodoroPreset[] = [
  { focusMin: 25, breakMin: 5 },
  { focusMin: 50, breakMin: 10 },
];

export interface PomodoroState {
  phase: PomodoroPhase;
  remainingMs: number;
  running: boolean;
  focusMin: number;
  breakMin: number;
  completedCycles: number;
  finishedPhase: PomodoroPhase | null;
}

const phaseDurationMs = (phase: PomodoroPhase, focusMin: number, breakMin: number) =>
  (phase === 'focus' ? focusMin : breakMin) * 60_000;

export function createPomodoro(preset: PomodoroPreset = POMODORO_PRESETS[0]!): PomodoroState {
  return {
    phase: 'focus',
    remainingMs: preset.focusMin * 60_000,
    running: false,
    focusMin: preset.focusMin,
    breakMin: preset.breakMin,
    completedCycles: 0,
    finishedPhase: null,
  };
}

export function togglePomodoro(s: PomodoroState): PomodoroState {
  return { ...s, running: !s.running, finishedPhase: null };
}

export function resetPomodoro(s: PomodoroState): PomodoroState {
  return {
    ...s,
    remainingMs: phaseDurationMs(s.phase, s.focusMin, s.breakMin),
    running: false,
    finishedPhase: null,
  };
}

export function switchPomodoroPhase(s: PomodoroState, phase: PomodoroPhase): PomodoroState {
  return {
    ...s,
    phase,
    remainingMs: phaseDurationMs(phase, s.focusMin, s.breakMin),
    running: false,
    finishedPhase: null,
  };
}

export function setPomodoroPreset(s: PomodoroState, preset: PomodoroPreset): PomodoroState {
  return {
    ...s,
    phase: 'focus',
    focusMin: preset.focusMin,
    breakMin: preset.breakMin,
    remainingMs: preset.focusMin * 60_000,
    running: false,
    finishedPhase: null,
  };
}

export function tickPomodoro(s: PomodoroState, dtMs: number): PomodoroState {
  if (!s.running || dtMs <= 0) return s;
  const next = s.remainingMs - dtMs;
  if (next > 0) return { ...s, remainingMs: next };
  const finished = s.phase;
  const nextPhase: PomodoroPhase = finished === 'focus' ? 'break' : 'focus';
  return {
    ...s,
    phase: nextPhase,
    remainingMs: phaseDurationMs(nextPhase, s.focusMin, s.breakMin),
    running: false,
    completedCycles: s.completedCycles + (finished === 'focus' ? 1 : 0),
    finishedPhase: finished,
  };
}

export function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

// 集中タイム中は、勉強以外の画面へ移れない
const LOCKED_DURING_FOCUS: readonly string[] = ['forge', 'decks', 'stats'];

export function isFocusLocked(s: PomodoroState, tab: string): boolean {
  return s.running && s.phase === 'focus' && LOCKED_DURING_FOCUS.includes(tab);
}
