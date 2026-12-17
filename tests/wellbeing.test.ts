import { describe, expect, it } from 'vitest';
import {
  createPomodoro,
  formatTimer,
  POMODORO_PRESETS,
  resetPomodoro,
  setPomodoroPreset,
  switchPomodoroPhase,
  tickPomodoro,
  togglePomodoro,
  isFocusLocked,
} from '../src/engine/wellbeing';

describe('pomodoro timer', () => {
  it('starts paused at 25:00 focus and counts down only while running', () => {
    const s0 = createPomodoro();
    expect(s0.running).toBe(false);
    expect(formatTimer(s0.remainingMs)).toBe('25:00');
    expect(tickPomodoro(s0, 10_000)).toBe(s0);

    const s1 = tickPomodoro(togglePomodoro(s0), 61_000);
    expect(formatTimer(s1.remainingMs)).toBe('23:59');
  });

  it('transitions from focus to break on completion and increments completed cycles', () => {
    const running = togglePomodoro(createPomodoro());
    const done = tickPomodoro(running, 25 * 60_000);
    expect(done.phase).toBe('break');
    expect(done.running).toBe(false);
    expect(done.completedCycles).toBe(1);
    expect(done.finishedPhase).toBe('focus');
    expect(formatTimer(done.remainingMs)).toBe('05:00');
  });

  it('supports switching phase, resetting, and changing presets', () => {
    const s = setPomodoroPreset(createPomodoro(), POMODORO_PRESETS[1]!);
    expect(formatTimer(s.remainingMs)).toBe('50:00');
    const brk = switchPomodoroPhase(s, 'break');
    expect(formatTimer(brk.remainingMs)).toBe('10:00');
    const ticked = tickPomodoro(togglePomodoro(brk), 30_000);
    expect(formatTimer(resetPomodoro(ticked).remainingMs)).toBe('10:00');
  });
});

describe('focus lock', () => {
  const focusing = togglePomodoro(createPomodoro());

  it('blocks forge, decks and stats only while a focus session runs', () => {
    for (const tab of ['forge', 'decks', 'stats']) expect(isFocusLocked(focusing, tab)).toBe(true);
    for (const tab of ['home', 'rush', 'siege']) expect(isFocusLocked(focusing, tab)).toBe(false);
    expect(isFocusLocked(createPomodoro(), 'forge')).toBe(false);
    expect(isFocusLocked(togglePomodoro(switchPomodoroPhase(focusing, 'break')), 'forge')).toBe(false);
  });
});
