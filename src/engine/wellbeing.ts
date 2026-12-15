export const BREAK_AFTER_MS = 25 * 60_000;
export const SNOOZE_MS = 5 * 60_000;
export const AWAY_RESET_MS = 5 * 60_000; // これ以上離れていたら休憩したとみなす

export interface UsageSession {
  last: number;
  activeMs: number;
  awayMs: number;
}

export const createSession = (now: number): UsageSession => ({ last: now, activeMs: 0, awayMs: 0 });

export function tickSession(s: UsageSession, now: number, visible: boolean): UsageSession {
  const delta = Math.max(0, now - s.last);
  // スリープ復帰のような大きな空きも離席に数える
  const away = !visible || delta >= AWAY_RESET_MS;
  const awayMs = away ? s.awayMs + delta : 0;
  if (awayMs >= AWAY_RESET_MS) return { last: now, activeMs: 0, awayMs };
  return { last: now, activeMs: s.activeMs + (away ? 0 : delta), awayMs };
}

export const snooze = (s: UsageSession): UsageSession => ({ ...s, activeMs: BREAK_AFTER_MS - SNOOZE_MS });
