import { describe, expect, it } from 'vitest';
import { speechLang } from '../src/engine/tts';

describe('speechLang', () => {
  it('reads English words in English even on the Japanese UI', () => {
    expect(speechLang('photosynthesis', 'ja')).toBe('en-US');
    expect(speechLang('What is a heap?', 'ja')).toBe('en-US');
    expect(speechLang('photosynthesis', 'en')).toBe('en-US');
  });

  it('reads Japanese text in Japanese', () => {
    expect(speechLang('光合成とは？', 'ja')).toBe('ja-JP');
    expect(speechLang('光合成とは？', 'en')).toBe('ja-JP');
    expect(speechLang('heapは木である', 'ja')).toBe('ja-JP');
  });

  it('follows the UI language for mostly English text and for digits', () => {
    const mixed = 'The Japanese word for cat is 猫';
    expect(speechLang(mixed, 'ja')).toBe('ja-JP');
    expect(speechLang(mixed, 'en')).toBe('en-US');
    expect(speechLang('2 + 3', 'ja')).toBe('ja-JP');
    expect(speechLang('2 + 3', 'en')).toBe('en-US');
  });
});
