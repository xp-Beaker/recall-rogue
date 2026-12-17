import type { CardDraft, Deck, StudyCard } from '../types/card';
import type { AppStorage, Language } from '../types/settings';
import { createFsrsData } from './fsrs';

export type DraftError = 'prompt' | 'answer' | 'choices';

export const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// 空白を整え、answerModeに合わない項目を落とす
export function cleanDraft(draft: CardDraft): CardDraft {
  const optional = (text?: string) => text?.trim() || undefined;
  return {
    cardType: draft.cardType,
    answerMode: draft.answerMode,
    prompt: draft.prompt.trim(),
    answer: draft.answer.trim(),
    choices:
      draft.answerMode === 'multiple-choice' ? (draft.choices ?? []).map((c) => c.trim()).filter(Boolean) : undefined,
    hint: optional(draft.hint),
    explanation: optional(draft.explanation),
    difficultyTier: draft.difficultyTier,
    tags: draft.tags.map((t) => t.trim()).filter(Boolean),
  };
}

// cleanDraft済みの内容を検査する。4択の正誤判定は文字列の一致なので、正解は選択肢に含まれる必要がある
export function validateDraft(draft: CardDraft): DraftError | null {
  if (!draft.prompt) return 'prompt';
  if (!draft.answer) return 'answer';
  if (draft.answerMode === 'multiple-choice') {
    const choices = draft.choices ?? [];
    if (choices.length !== 4 || new Set(choices).size !== 4 || !choices.includes(draft.answer)) return 'choices';
  }
  return null;
}

export function createDeck(title: string, language: Language, now: Date): Deck {
  return { id: createId('deck'), title: title.trim(), description: '', language, createdAt: now.toISOString() };
}

export function addCards(data: AppStorage, deckId: string, drafts: readonly CardDraft[], now: Date): AppStorage {
  const cards: StudyCard[] = drafts.map((draft) => ({
    ...cleanDraft(draft),
    id: createId('card'),
    deckId,
    fsrs: createFsrsData(now),
    createdAt: now.toISOString(),
  }));
  return { ...data, cards: [...data.cards, ...cards] };
}

// deckIdが空なら、titleの名前で新しいデッキを作って追加する
export interface DeckTarget {
  deckId: string;
  title: string;
}

export function addToTarget(data: AppStorage, target: DeckTarget, drafts: readonly CardDraft[], now: Date): AppStorage {
  if (target.deckId) return addCards(data, target.deckId, drafts, now);
  const deck = createDeck(target.title, data.language, now);
  return addCards({ ...data, decks: [...data.decks, deck] }, deck.id, drafts, now);
}

// 学習状態（FSRS）は残して内容だけ差し替える
export function updateCard(data: AppStorage, cardId: string, draft: CardDraft): AppStorage {
  return {
    ...data,
    cards: data.cards.map((c) => (c.id === cardId ? { ...c, ...cleanDraft(draft), edited: true } : c)),
  };
}

export function deleteCard(data: AppStorage, cardId: string): AppStorage {
  return { ...data, cards: data.cards.filter((c) => c.id !== cardId) };
}

export function deleteDeck(data: AppStorage, deckId: string): AppStorage {
  return {
    ...data,
    decks: data.decks.filter((d) => d.id !== deckId),
    cards: data.cards.filter((c) => c.deckId !== deckId),
  };
}

// 全カードのタグを重複なしで並べる
export function collectTags(cards: readonly { tags: readonly string[] }[]): string[] {
  return [...new Set(cards.flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b));
}

const splitTags = (input: string) => input.split(/\s+/).filter(Boolean);

// 入力欄の末尾で打ちかけの文字列。空白で終わる、または既存タグと一致するなら打ちかけは無い
function partialTag(input: string, allTags: readonly string[]): string {
  if (/\s$/.test(input)) return '';
  const last = splitTags(input).pop() ?? '';
  return allTags.includes(last) ? '' : last;
}

// 打ちかけの文字列で絞った候補と、すでに入力欄にあるかどうか
export function suggestTags(allTags: readonly string[], input: string): { tag: string; selected: boolean }[] {
  const partial = partialTag(input, allTags).toLowerCase();
  const current = new Set(splitTags(input));
  return allTags
    .filter((tag) => current.has(tag) || tag.toLowerCase().includes(partial))
    .map((tag) => ({ tag, selected: current.has(tag) }));
}

// 候補を入力欄へ足す。打ちかけがその候補の一部なら置き換える
export function addTag(allTags: readonly string[], input: string, tag: string): string {
  const tags = splitTags(input);
  if (tags.includes(tag)) return input;
  const partial = partialTag(input, allTags).toLowerCase();
  if (partial && tag.toLowerCase().includes(partial)) tags.pop();
  return `${[...tags, tag].join(' ')} `;
}
