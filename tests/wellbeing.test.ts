import { describe, expect, it } from 'vitest';
import {
  AWAY_RESET_MS,
  BREAK_AFTER_MS,
  createSession,
  SNOOZE_MS,
  snooze,
  tickSession,
  type UsageSession,
} from '../src/engine/wellbeing';

// 1秒ごとにtickを重ねる
const advance = (s: UsageSession, ms: number, visible = true) => {
  let next = s;
  for (let t = 0; t < ms; t += 1000) next = tickSession(next, next.last + 1000, visible);
  return next;
};

describe('wellbeing session', () => {
  it('reaches the break threshold after 25 continuous minutes', () => {
    const almost = advance(createSession(0), BREAK_AFTER_MS - 1000);
    expect(almost.activeMs).toBeLessThan(BREAK_AFTER_MS);
    expect(advance(almost, 1000).activeMs).toBe(BREAK_AFTER_MS);
  });

  it('keeps the time across a short absence', () => {
    const active = advance(createSession(0), 60_000);
    const back = advance(advance(active, AWAY_RESET_MS - 1000, false), 1000);
    expect(back.activeMs).toBe(61_000);
  });

  it('resets after 5 minutes away, including a sleep gap', () => {
    const active = advance(createSession(0), 60_000);
    expect(advance(active, AWAY_RESET_MS, false).activeMs).toBe(0);
    expect(tickSession(active, active.last + AWAY_RESET_MS, true).activeMs).toBe(0);
  });

  it('reminds again 5 minutes after snoozing', () => {
    const snoozed = snooze(advance(createSession(0), BREAK_AFTER_MS));
    expect(advance(snoozed, SNOOZE_MS - 1000).activeMs).toBeLessThan(BREAK_AFTER_MS);
    expect(advance(snoozed, SNOOZE_MS).activeMs).toBe(BREAK_AFTER_MS);
  });
});
