import { describe, expect, it } from 'vitest';
import { addTag, collectTags, suggestTags } from '../src/engine/deck';

const all = collectTags([{ tags: ['physics', 'algo'] }, { tags: ['algo', 'cs'] }]);
const names = (input: string) => suggestTags(all, input).map((s) => s.tag);

describe('tag suggestions', () => {
  it('lists every existing tag once', () => {
    expect(all).toEqual(['algo', 'cs', 'physics']);
  });

  it('filters by the word being typed and keeps chosen tags highlighted', () => {
    expect(names('')).toEqual(all);
    expect(names('cs phy')).toEqual(['cs', 'physics']);
    expect(suggestTags(all, 'cs phy')[0]).toEqual({ tag: 'cs', selected: true });
    expect(names('cs ')).toEqual(all);
  });

  it('adds a tag, replacing the half-typed word without duplicating', () => {
    expect(addTag(all, 'cs phy', 'physics')).toBe('cs physics ');
    expect(addTag(all, 'cs', 'algo')).toBe('cs algo ');
    expect(addTag(all, 'cs ', 'cs')).toBe('cs ');
  });
});
