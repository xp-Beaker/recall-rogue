import { describe, expect, it } from 'vitest';
import { decodeText, exportBackup, parseBackup, parseCardTable } from '../src/services/importer';
import { createDefaultStorage } from '../src/storage/persistence';
import type { AppStorage } from '../src/types/settings';

const now = new Date(2026, 11, 15, 12);
const storage = () => createDefaultStorage({ now, language: 'ja' });
const backup = (change: (data: AppStorage) => unknown) => {
  const data = storage();
  change(data);
  return parseBackup(exportBackup(data, now), now);
};

describe('parseCardTable', () => {
  it('reads quoted CSV fields containing commas, quotes and newlines', () => {
    const result = parseCardTable('front,back\r\n"a, b","line1\nline2 ""x"""\r\n,empty\r\n');
    expect(result.delimiter).toBe(',');
    expect(result.cards).toMatchObject([{ prompt: 'a, b', answer: 'line1\nline2 "x"' }]);
    expect(result.skipped).toBe(1);
  });

  it('reads TSV with a quoted newline', () => {
    const result = parseCardTable('問題\t解答\n"一行目\n二行目"\t答え\n');
    expect(result.delimiter).toBe('\t');
    expect(result.cards).toMatchObject([{ prompt: '一行目\n二行目', answer: '答え' }]);
  });

  it('follows the Anki meta lines and skips the guid column', () => {
    const result = parseCardTable(
      '#separator:tab\n#html:true\n#guid column:1\nx1Yz\t<div>a &lt; b</div>\tyes<br>no\n',
    );
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0]).toMatchObject({ prompt: 'a < b', answer: 'yes\nno', tags: [] });
  });
});

describe('decodeText', () => {
  it('reads UTF-8 and falls back to Shift_JIS', () => {
    expect(decodeText(new TextEncoder().encode('あ,い').buffer)).toBe('あ,い');
    expect(decodeText(new Uint8Array([0x82, 0xa0, 0x2c, 0x82, 0xa2]).buffer)).toBe('あ,い');
  });
});

describe('backup', () => {
  it('leaves the API key out of the export', () => {
    const data = { ...storage(), apiKey: 'secret-key' };
    const text = exportBackup(data, now);
    expect(text).not.toContain('secret-key');
    expect(JSON.parse(text)).not.toHaveProperty('apiKey');
    expect(data.apiKey).toBe('secret-key');
  });

  it('round-trips a valid backup', () => {
    const result = backup(() => {});
    expect(result.ok && result.data.cards).toEqual(storage().cards);
  });

  it('rejects a different schemaVersion', () => {
    expect(backup((d) => Object.assign(d, { schemaVersion: 2 }))).toEqual({ ok: false, error: 'schema' });
  });

  it('rejects a card whose deckId has no deck', () => {
    expect(backup((d) => (d.cards[0]!.deckId = 'missing'))).toEqual({ ok: false, error: 'invalid' });
  });

  it('accepts a study date string and rejects other types', () => {
    const ok = backup((d) => (d.hero.lastStudyDate = '2026-12-15'));
    expect(ok.ok && ok.data.hero.lastStudyDate).toBe('2026-12-15');
    expect(backup((d) => Object.assign(d.hero, { lastStudyDate: 5 }))).toEqual({ ok: false, error: 'invalid' });
  });
});
