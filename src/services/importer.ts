import { cleanDraft, validateDraft } from '../engine/deck';
import {
  applyDailyRollover,
  createDefaultAccessibility,
  createDefaultHero,
  SCHEMA_VERSION,
  toLocalDate,
} from '../storage/persistence';
import type { AnswerMode, CardDraft, CardType } from '../types/card';
import type { HeroState } from '../types/game';
import type { AccessibilitySettings, AppStorage } from '../types/settings';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

// Excelが書き出すShift_JISのCSVも読めるようにする
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder('shift_jis').decode(buffer);
  }
}

// 引用符内の区切り文字・改行・""を扱う
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (char !== '\r') field += char;
  }
  if (field !== '' || row.length > 0) rows.push([...row, field]);
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

export function detectDelimiter(text: string): string {
  // 1行目の引用符の外にある区切り文字を数える。タブがあればTSVとみなす
  const first = text.split('\n').find((line) => line.trim() !== '') ?? '';
  const outside = first.replace(/"(?:[^"]|"")*"/g, '');
  if (outside.includes('\t')) return '\t';
  const count = (d: string) => outside.split(d).length - 1;
  return count(';') > count(',') ? ';' : ',';
}

const SEPARATORS: Record<string, string> = { tab: '\t', comma: ',', semicolon: ';', pipe: '|', space: ' ' };

const HEADERS = {
  prompt: ['front', 'prompt', 'question', '問題', '表'],
  answer: ['back', 'answer', '解答', '裏'],
  hint: ['hint', 'ヒント'],
  explanation: ['explanation', '解説'],
  tags: ['tags', 'tag', 'タグ'],
  type: ['type', 'cardtype', '種類'],
  choices: ['choices', '選択肢'],
  tier: ['tier', 'difficulty', '難易度'],
} as const;

type Column = keyof typeof HEADERS;

function findColumns(header: readonly string[]): Partial<Record<Column, number>> | null {
  const columns: Partial<Record<Column, number>> = {};
  header.forEach((cell, i) => {
    const name = cell.trim().toLowerCase();
    for (const key of Object.keys(HEADERS) as Column[]) {
      if ((HEADERS[key] as readonly string[]).includes(name)) columns[key] ??= i;
    }
  });
  return columns.prompt !== undefined && columns.answer !== undefined ? columns : null;
}

const ENTITIES: Record<string, string> = { nbsp: ' ', lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' };

// HTMLと宣言されたファイルだけタグを除く（数式の「a<b」を壊さない）
function toPlain(text: string, html: boolean): string {
  const lines = text.replace(/<br\s*\/?>/gi, '\n');
  if (!html) return lines;
  return lines
    .replace(/<\/(div|p|li)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(nbsp|lt|gt|quot|amp|#39);/g, (entity, name: string) => ENTITIES[name] ?? entity);
}

export interface ImportResult {
  cards: CardDraft[];
  skipped: number; // 問題文か解答が空の行
  delimiter: string;
}

export function parseCardTable(text: string): ImportResult {
  const lines = text.replace(/^﻿/, '').split('\n');
  // Ankiのエクスポートは先頭に「#キー:値」の行が並ぶ
  const meta: Record<string, string> = {};
  let start = 0;
  for (; start < lines.length; start += 1) {
    const match = /^#([^:]+):(.*)$/.exec(lines[start]!.replace(/\r$/, ''));
    if (!match) break;
    meta[match[1]!.trim().toLowerCase()] = match[2]!;
  }
  const body = lines.slice(start).join('\n');
  const separator = meta.separator?.trim().toLowerCase();
  const delimiter = separator ? (SEPARATORS[separator] ?? meta.separator!) : detectDelimiter(body);
  const html = meta.html?.trim().toLowerCase() === 'true';

  let rows = parseDelimited(body, delimiter);
  const headerRow = meta.columns !== undefined ? meta.columns.split(delimiter) : (rows[0] ?? []);
  let columns = findColumns(headerRow);
  if (columns && meta.columns === undefined) rows = rows.slice(1);

  // GUID・ノートタイプ・デッキ名の列は内容ではないので飛ばす
  const special = ['guid column', 'notetype column', 'deck column'].map((k) => Number(meta[k]) - 1);
  const tagsColumn = Number(meta['tags column']) - 1;

  const cards: CardDraft[] = [];
  let skipped = 0;
  for (const row of rows) {
    if (!columns) {
      const content = row.map((_, i) => i).filter((i) => !special.includes(i) && i !== tagsColumn);
      columns = { prompt: content[0], answer: content[1], tags: tagsColumn >= 0 ? tagsColumn : content[2] };
    }
    const get = (key: Column) => {
      const index = columns![key];
      return index === undefined ? '' : toPlain(row[index] ?? '', html).trim();
    };
    const choices = get('choices').split('|').map((c) => c.trim()).filter(Boolean);
    const cardType: CardType = get('type').toLowerCase() === 'problem' ? 'problem' : 'flashcard';
    const tier = Number(get('tier'));
    let draft = cleanDraft({
      cardType,
      answerMode: choices.length > 0 ? 'multiple-choice' : 'self-grade',
      prompt: get('prompt'),
      answer: get('answer'),
      choices,
      hint: get('hint'),
      explanation: get('explanation'),
      difficultyTier: tier === 2 || tier === 3 ? tier : 1,
      tags: get('tags').split(/\s+/),
    });
    // 4択の形になっていない行は自己評価カードとして取り込む
    if (validateDraft(draft) === 'choices') draft = { ...draft, answerMode: 'self-grade', choices: undefined };
    if (validateDraft(draft)) skipped += 1;
    else cards.push(draft);
  }
  return { cards, skipped, delimiter };
}

export function exportBackup(data: AppStorage, now: Date): string {
  // APIキーはファイルに含めない
  const rest: AppStorage = { ...data };
  delete rest.apiKey;
  return JSON.stringify({ ...rest, exportedAt: now.toISOString() }, null, 2);
}

export type BackupError = 'json' | 'schema' | 'invalid';
export type BackupResult = { ok: true; data: AppStorage } | { ok: false; error: BackupError };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every(isString);
const isDate = (v: unknown) => isString(v) && !Number.isNaN(Date.parse(v));
const optionalString = (v: unknown) => v === undefined || isString(v);

const CARD_TYPES: readonly CardType[] = ['flashcard', 'problem'];
const ANSWER_MODES: readonly AnswerMode[] = ['self-grade', 'multiple-choice', 'short-answer'];
const FSRS_NUMBERS = ['stability', 'difficulty', 'elapsed_days', 'scheduled_days', 'learning_steps', 'reps', 'lapses'];

function isDeck(v: unknown): boolean {
  return isObj(v) && isString(v.id) && isString(v.title) && isString(v.description) && isString(v.createdAt);
}

function isCard(v: unknown): boolean {
  if (!isObj(v) || !isObj(v.fsrs)) return false;
  const fsrs = v.fsrs;
  return (
    isString(v.id) &&
    isString(v.deckId) &&
    CARD_TYPES.includes(v.cardType as CardType) &&
    ANSWER_MODES.includes(v.answerMode as AnswerMode) &&
    isString(v.prompt) &&
    isString(v.answer) &&
    (v.choices === undefined || isStrings(v.choices)) &&
    (v.answerMode !== 'multiple-choice' || (isStrings(v.choices) && v.choices.includes(v.answer))) &&
    optionalString(v.hint) &&
    optionalString(v.explanation) &&
    [1, 2, 3].includes(v.difficultyTier as number) &&
    isStrings(v.tags) &&
    isString(v.createdAt) &&
    isDate(fsrs.due) &&
    (fsrs.last_review === undefined || isDate(fsrs.last_review)) &&
    FSRS_NUMBERS.every((key) => isNumber(fsrs[key])) &&
    [0, 1, 2, 3].includes(fsrs.state as number)
  );
}

// 既定値と同じ型の項目だけを受け付ける
function isHero(v: unknown, defaults: HeroState): boolean {
  if (!isObj(v)) return false;
  return Object.entries(defaults).every(([key, expected]) => {
    const value = v[key];
    if (value === undefined) return true;
    // 既定値がnullの項目（lastStudyDate）は文字列かnull
    if (expected === null) return value === null || isString(value);
    if (Array.isArray(expected)) return isStrings(value);
    if (typeof expected === 'number') return isNumber(value);
    if (typeof expected === 'string') return isString(value);
    return isObj(value) && Object.values(value).every(isNumber);
  });
}

function readAccessibility(v: unknown): AccessibilitySettings {
  const result = createDefaultAccessibility();
  if (!isObj(v)) return result;
  for (const key of ['highContrast', 'reducedMotion', 'dyslexiaFont', 'ttsEnabled', 'muted'] as const) {
    if (typeof v[key] === 'boolean') result[key] = v[key];
  }
  if (v.theme === 'light') result.theme = 'light';
  if (v.fontScale === 1.15 || v.fontScale === 1.3) result.fontScale = v.fontScale;
  if (isNumber(v.ttsRate)) result.ttsRate = Math.min(1.4, Math.max(0.8, v.ttsRate));
  if (v.siegeTimerSpeed === 0.5) result.siegeTimerSpeed = 0.5;
  return result;
}

const unique = (list: unknown[]) => new Set(list.map((x) => (x as Obj).id)).size === list.length;

export function parseBackup(text: string, now: Date): BackupResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'json' };
  }
  if (!isObj(raw) || raw.schemaVersion !== SCHEMA_VERSION) return { ok: false, error: 'schema' };
  const defaults = createDefaultHero(toLocalDate(now));
  const { decks, cards, hero, language } = raw;
  if (
    (language !== 'en' && language !== 'ja') ||
    !isHero(hero, defaults) ||
    !Array.isArray(decks) ||
    !decks.every(isDeck) ||
    !Array.isArray(cards) ||
    !cards.every(isCard) ||
    !unique(decks) ||
    !unique(cards)
  ) {
    return { ok: false, error: 'invalid' };
  }
  const deckIds = new Set(decks.map((d) => (d as Obj).id));
  if (!cards.every((c) => deckIds.has((c as Obj).deckId))) return { ok: false, error: 'invalid' };
  return {
    ok: true,
    data: {
      schemaVersion: SCHEMA_VERSION,
      language,
      hero: applyDailyRollover({ ...defaults, ...(hero as Partial<HeroState>) }, now),
      decks: decks as AppStorage['decks'],
      cards: cards as AppStorage['cards'],
      accessibility: readAccessibility(raw.accessibility),
    },
  };
}
