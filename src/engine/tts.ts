import type { Language } from '../types/settings';

const JAPANESE = /[぀-ヿ㐀-鿿]/g;

// 日本語を含まない英字の本文はen-US。それ以外は、日本語UIか本文の3割以上が日本語ならja-JPで読む
export function speechLang(text: string, uiLanguage: Language): 'ja-JP' | 'en-US' {
  const length = text.replace(/\s/g, '').length;
  const japanese = text.match(JAPANESE)?.length ?? 0;
  // 日本語UIで英単語カードを学ぶときは英語の発音にする
  if (japanese === 0 && /[A-Za-z]/.test(text)) return 'en-US';
  return uiLanguage === 'ja' || (length > 0 && japanese / length > 0.3) ? 'ja-JP' : 'en-US';
}

export const isSpeechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function stopSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

export function speak(text: string, uiLanguage: Language, rate: number): void {
  if (!isSpeechSupported() || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = speechLang(text, uiLanguage);
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}
