import { describe, expect, it } from 'vitest';
import { DEMO_CONTENT, DEMO_EXPLAIN, DEMO_HINT } from '../src/services/demoContent';
import {
  demoExplanation,
  demoGenerate,
  demoHint,
  GeminiError,
  maskAnswer,
  parseGeneratedCards,
} from '../src/services/gemini';
import type { StudyCard } from '../src/types/card';

const raw = {
  cardType: 'flashcard',
  answerMode: 'multiple-choice',
  prompt: 'Q',
  answer: 'b',
  choices: ['a', 'b', 'c', 'd'],
  hint: 'h',
  explanation: 'e',
  difficultyTier: 2,
  tags: ['t'],
};
const studyCard = (overrides: Partial<StudyCard> = {}) =>
  ({ prompt: 'Q', answer: 'heap', ...overrides }) as StudyCard;

describe('parseGeneratedCards', () => {
  it('parses a valid response', () => {
    expect(parseGeneratedCards(JSON.stringify({ cards: [raw] }))).toEqual([raw]);
  });

  it('strips a code fence', () => {
    const text = '```json\n' + JSON.stringify({ cards: [raw] }) + '\n```';
    expect(parseGeneratedCards(text)).toHaveLength(1);
  });

  it('falls back to self-grade when the choices are invalid', () => {
    const [card] = parseGeneratedCards(JSON.stringify([{ ...raw, choices: ['a', 'c'] }]));
    expect(card?.answerMode).toBe('self-grade');
    expect(card?.choices).toBeUndefined();
  });

  it('throws on broken JSON, a missing list, or no usable card', () => {
    for (const text of ['not json', '{}', 'null', JSON.stringify({ cards: [{ prompt: '' }] })]) {
      expect(() => parseGeneratedCards(text), text).toThrow(GeminiError);
    }
  });
});

describe('maskAnswer', () => {
  it('masks alphanumeric answers only at word boundaries', () => {
    expect(maskAnswer('Heap, not heaps: heap', 'heap')).toBe('___, not heaps: ___');
    expect(maskAnswer('15 minus 5', '5')).toBe('15 minus ___');
  });

  it('masks Japanese answers and ignores an empty answer', () => {
    expect(maskAnswer('答えは運動エネルギーです', '運動エネルギー')).toBe('答えは___です');
    expect(maskAnswer('hint', '  ')).toBe('hint');
  });
});

describe('demo mode', () => {
  it('returns the prepared cards', async () => {
    await expect(demoGenerate('cs', 'ja', 0)).resolves.toBe(DEMO_CONTENT.cs.ja.cards);
  });

  it('masks the answer in the card hint and has a default hint', async () => {
    await expect(demoHint(studyCard({ hint: 'Use a heap.' }), 'en', 0)).resolves.toBe('Use a ___.');
    await expect(demoHint(studyCard(), 'ja', 0)).resolves.toBe(DEMO_HINT.ja);
  });

  it('numbers the explanation steps and skips a missing explanation', async () => {
    await expect(demoExplanation(studyCard({ explanation: 'Why.' }), 'en', 0)).resolves.toBe(
      `1. Why.\n2. → heap\n3. ${DEMO_EXPLAIN.en}`,
    );
    await expect(demoExplanation(studyCard(), 'en', 0)).resolves.toBe(`1. → heap\n2. ${DEMO_EXPLAIN.en}`);
  });
});
