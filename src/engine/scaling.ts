export interface StageStats {
  hp: number;
  atk: number;
  gold: number;
}

const RUSH_BASE: StageStats = { hp: 140, atk: 8, gold: 120 };
const RUSH_EARLY: StageStats = { hp: 1.65, atk: 1.4, gold: 1.7 };
const RUSH_LATE: StageStats = { hp: 2.3, atk: 1.85, gold: 2.0 };
export const RUSH_EARLY_LAST_STAGE = 10;

// Stage1はLv1ヒーロー（ATK15・DEF5・HP100）で、Tier1を約5問で撃破でき、約150秒耐える値
// HP = 15×6×5問、ATK = 100HP÷150秒 + DEF5×0.6。GoldはPLAN.mdに指定が無いため仮の値
const SIEGE_BASE: StageStats = { hp: 450, atk: 11 / 3, gold: 150 };
const SIEGE_MIN_DPS = 0.5;
const SIEGE_GROWTH: StageStats = { hp: 2.0, atk: 1.35, gold: 1.9 };

function normalizeStage(stage: number): number {
  return Number.isFinite(stage) ? Math.max(1, Math.floor(stage)) : 1;
}

export function getRushBossStats(stage: number): StageStats {
  const s = normalizeStage(stage);
  const early = Math.min(s, RUSH_EARLY_LAST_STAGE) - 1;
  const late = Math.max(0, s - RUSH_EARLY_LAST_STAGE);
  const scale = (key: keyof StageStats) =>
    RUSH_BASE[key] * RUSH_EARLY[key] ** early * RUSH_LATE[key] ** late;
  return { hp: Math.round(scale('hp')), atk: Math.round(scale('atk')), gold: Math.round(scale('gold')) };
}

export function getSiegeBossStats(stage: number): StageStats {
  const n = normalizeStage(stage) - 1;
  return {
    hp: Math.round(SIEGE_BASE.hp * SIEGE_GROWTH.hp ** n),
    atk: SIEGE_BASE.atk * SIEGE_GROWTH.atk ** n, // 秒あたりの値なので丸めない
    gold: Math.round(SIEGE_BASE.gold * SIEGE_GROWTH.gold ** n),
  };
}

export function getSiegeDps(bossAtk: number, def: number, timerSpeed: number): number {
  return Math.max(SIEGE_MIN_DPS, bossAtk - def * 0.6) * timerSpeed;
}

export function getSiegeEnduranceSeconds(
  hp: number,
  bossAtk: number,
  def: number,
  timerSpeed: number,
): number {
  return Math.max(0, hp) / getSiegeDps(bossAtk, def, timerSpeed);
}

const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];

export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '∞';
  const sign = value < 0 ? '-' : '';
  let n = Math.round(Math.abs(value));
  if (n < 1000) return n === 0 ? '0' : `${sign}${n}`;
  let tier = 0;
  // 999,950は「1000.0K」でなく「1.0M」にする
  while (n >= 999.95 && tier < SUFFIXES.length - 1) {
    n /= 1000;
    tier += 1;
  }
  if (n >= 999.95) return `${sign}${Math.abs(value).toExponential(1)}`;
  return `${sign}${n.toFixed(1)}${SUFFIXES[tier]}`;
}
