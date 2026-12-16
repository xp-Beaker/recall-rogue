import type { Deck, StudyCard } from './card';
import type { HeroState } from './game';

export type Language = 'en' | 'ja';

export interface LocalizedText {
  en: string;
  ja: string;
}

export type Theme = 'dark' | 'light';

export interface AccessibilitySettings {
  theme: Theme; // 高コントラストがオンの間は高コントラストが優先される
  highContrast: boolean;
  reducedMotion: boolean;
  dyslexiaFont: boolean;
  fontScale: 1 | 1.15 | 1.3;
  ttsEnabled: boolean;
  ttsRate: number; // 0.8～1.4
  siegeTimerSpeed: 1 | 0.5; // 0.5はZenモード
  muted: boolean;
}

export interface AppStorage {
  schemaVersion: 1;
  language: Language;
  apiKey?: string; // Gemini BYOK（端末内のみ）
  hero: HeroState;
  decks: Deck[];
  cards: StudyCard[];
  accessibility: AccessibilitySettings;
}
