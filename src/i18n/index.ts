import type { Language } from '../types/settings';
import { en, type Messages } from './en';
import { ja } from './ja';

export type { Messages };

export const messages: Record<Language, Messages> = { en, ja };

// 優先順：URLの?lang= → 保存済みの設定 → ブラウザ言語（日本語以外は英語）
export function detectLanguage(search: string, saved?: Language, browserLanguage = ''): Language {
  const param = new URLSearchParams(search).get('lang');
  if (param === 'en' || param === 'ja') return param;
  if (saved === 'en' || saved === 'ja') return saved;
  return browserLanguage.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}
