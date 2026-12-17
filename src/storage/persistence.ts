import type { HeroState } from '../types/game';
import type { AccessibilitySettings, AppStorage, Language } from '../types/settings';
import { createStarterContent } from '../data/starterDecks';

export const STORAGE_KEY = 'recall-rogue';
export const BACKUP_KEY = 'recall-rogue:backup';
export const SCHEMA_VERSION = 1;
export const DAILY_SHARD_CAP = 100;
export const RESERVE_SHARD_CAP = 300;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

export function toLocalDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// UTCの0時どうしで引くので夏時間の影響を受けない
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function createDefaultHero(today: string): HeroState {
  return {
    level: 1,
    xp: 0,
    xpToNext: 100,
    gold: 0,
    insightShards: 0,
    dailyShardsEarned: 0,
    dailyShardsDate: today,
    reserveShards: 0,
    maxHp: 100,
    atk: 15,
    def: 5,
    critChance: 0.1,
    critMultiplier: 2.0,
    goldMultiplier: 1.0,
    relicLevels: {},
    unlockedClasses: ['scholar'],
    activeClassId: 'scholar',
    weaponTier: 0,
    armorTier: 0,
    critTier: 0,
    unlockedSkills: ['eureka'],
    activeSkillId: 'eureka',
    maxUnlockedRushStage: 1,
    selectedRushStage: 1,
    maxUnlockedSiegeStage: 1,
    selectedSiegeStage: 1,
    siegeClears: 0,
    runsCompleted: 0,
    lastActiveDate: today,
    unopenedChests: 0,
    streakDays: 0,
    lastStudyDate: null,
  };
}

// 日付が進んだときだけ更新する（端末の日付を戻しても日次上限は復活しない）
export function applyDailyRollover(hero: HeroState, now: Date): HeroState {
  const today = toLocalDate(now);
  let next = hero;
  const last = hero.lastActiveDate;
  if (!last || today > last) {
    const missedDays = last ? Math.max(0, daysBetween(last, today) - 1) : 0;
    next = {
      ...next,
      lastActiveDate: today,
      reserveShards: Math.min(RESERVE_SHARD_CAP, next.reserveShards + missedDays * DAILY_SHARD_CAP),
    };
  }
  if (today > next.dailyShardsDate) {
    next = { ...next, dailyShardsDate: today, dailyShardsEarned: 0 };
  }
  return next;
}

export interface ShardGrant {
  earned: number; // 日次上限の枠から得た量
  recovered: number; // 備蓄から回収した量（日次上限に数えない）
}

export function grantShards(
  hero: HeroState,
  amount: number,
  now: Date,
  reserveMultiplier = 1,
): { hero: HeroState; grant: ShardGrant } {
  const current = applyDailyRollover(hero, now);
  const earned = Math.max(0, Math.min(amount, DAILY_SHARD_CAP - current.dailyShardsEarned));
  // 当日上限に達した後も、学習するたびに備蓄は回収できる
  const recovered = Math.max(0, Math.min(current.reserveShards, Math.floor(amount * reserveMultiplier)));
  return {
    hero: {
      ...current,
      insightShards: current.insightShards + earned + recovered,
      dailyShardsEarned: current.dailyShardsEarned + earned,
      reserveShards: current.reserveShards - recovered,
    },
    grant: { earned, recovered },
  };
}

export interface LoadOptions {
  now: Date;
  language: Language;
  reducedMotion?: boolean;
}

export function createDefaultAccessibility(reducedMotion = false): AccessibilitySettings {
  return {
    theme: 'dark',
    highContrast: false,
    reducedMotion,
    dyslexiaFont: false,
    fontScale: 1,
    ttsEnabled: false,
    ttsRate: 1,
    siegeTimerSpeed: 1,
    muted: false,
  };
}

export function createDefaultStorage({ now, language, reducedMotion }: LoadOptions): AppStorage {
  return {
    schemaVersion: SCHEMA_VERSION,
    language,
    hero: createDefaultHero(toLocalDate(now)),
    ...createStarterContent(language, now),
    accessibility: createDefaultAccessibility(reducedMotion),
  };
}

function isStoredData(value: unknown): value is AppStorage {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Partial<AppStorage>;
  return (
    data.schemaVersion === SCHEMA_VERSION &&
    typeof data.hero === 'object' &&
    data.hero !== null &&
    Array.isArray(data.decks) &&
    Array.isArray(data.cards)
  );
}

// 保存データの言語を返す。読めなければundefined
export function readSavedLanguage(store: StorageLike | undefined): Language | undefined {
  try {
    const data: unknown = JSON.parse(store?.getItem(STORAGE_KEY) ?? 'null');
    return isStoredData(data) ? data.language : undefined;
  } catch {
    return undefined;
  }
}

export function loadStorage(store: StorageLike | undefined, options: LoadOptions): AppStorage {
  let raw: string | null = null;
  try {
    raw = store?.getItem(STORAGE_KEY) ?? null;
    if (raw !== null) {
      const data: unknown = JSON.parse(raw);
      if (isStoredData(data)) {
        const defaults = createDefaultHero(toLocalDate(options.now));
        return {
          ...data,
          hero: applyDailyRollover({ ...defaults, ...data.hero }, options.now),
          accessibility: { ...createDefaultAccessibility(options.reducedMotion), ...data.accessibility },
        };
      }
    }
  } catch (error) {
    console.warn('Failed to load saved data', error);
  }
  // 読めないデータは上書きされる前に退避する
  if (raw !== null) {
    try {
      store?.setItem(BACKUP_KEY, raw);
    } catch (error) {
      console.warn('Failed to back up saved data', error);
    }
  }
  return createDefaultStorage(options);
}

export function saveStorage(store: StorageLike | undefined, data: AppStorage): boolean {
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.warn('Failed to save data', error);
    return false;
  }
}
