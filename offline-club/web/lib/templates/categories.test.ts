import { describe, it, expect } from 'vitest';
import { APP_CATEGORIES, categoryForPackage, sharedCategories } from './categories';

describe('categoryForPackage', () => {
  it.each([
    ['com.zhiliaoapp.musically', 'short-video'],
    ['com.google.android.youtube', 'short-video'],
    ['com.duolingo', 'language'],
    ['com.strava', 'fitness'],
    ['com.spotify.music', 'music'],
    ['com.pinterest', 'creative'],
    ['com.netflix.mediaclient', 'video'],
    ['com.instagram.android', 'photo'],
    ['com.supercell.clashofclans', 'games'],
    ['com.king.candycrushsaga', 'games'],
    ['com.mojang.minecraftpe', 'games'],
  ] as const)('%s -> %s', (pkg, category) => {
    expect(categoryForPackage(pkg)).toBe(category);
  });

  it('matches games by known vendor prefix', () => {
    expect(categoryForPackage('com.supercell.brawlstars')).toBe('games');
  });

  it('is case-insensitive and trims whitespace', () => {
    expect(categoryForPackage('  COM.Duolingo ')).toBe('language');
  });

  it('returns null for unknown packages', () => {
    expect(categoryForPackage('com.example.unknown')).toBeNull();
    expect(categoryForPackage('')).toBeNull();
  });

  it('does not treat a lookalike prefix as a match', () => {
    expect(categoryForPackage('com.stravaganza.app')).toBeNull();
  });

  it('only returns known categories', () => {
    expect(APP_CATEGORIES).toContain(categoryForPackage('com.strava'));
  });
});

describe('sharedCategories', () => {
  it('returns unique categories both users have, in the first list order', () => {
    const a = ['com.zhiliaoapp.musically', 'com.duolingo', 'com.supercell.clashroyale', 'com.unknown'];
    const b = ['com.king.candycrushsaga', 'com.zhiliaoapp.musically', 'com.unknown'];
    expect(sharedCategories(a, b)).toEqual(['short-video', 'games']);
  });

  it('returns an empty list when nothing is shared', () => {
    expect(sharedCategories(['com.strava'], ['com.spotify.music'])).toEqual([]);
  });
});
