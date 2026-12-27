import { describe, it, expect } from 'vitest';
import { matchLang } from '../params.js';

describe('[lang=lang] param matcher', () => {
  it.each(['nl', 'de', 'en'])('accepts %s', (lang) => {
    expect(matchLang(lang)).toBe(lang);
  });

  it.each(['fr', 'NL', 'nl/', '', 'nlnl', 'nl-be', 'en;', 'enen'])('rejects %s', (bad) => {
    expect(matchLang(bad)).toBeUndefined();
  });
});
