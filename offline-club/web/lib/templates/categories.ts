/**
 * App categories used to pick offline activities when two people share no hobby.
 * Only the category is used; raw package names never leave this module's callers.
 */
export const APP_CATEGORIES = [
  'games',
  'language',
  'fitness',
  'music',
  'creative',
  'video',
  'photo',
  'short-video',
] as const;

export type AppCategory = (typeof APP_CATEGORIES)[number];

/** Exact Android package name -> category. Keys are lowercase. */
export const CATEGORY_BY_PACKAGE: Readonly<Record<string, AppCategory>> = {
  // short-video
  'com.zhiliaoapp.musically': 'short-video', // TikTok
  'com.ss.android.ugc.trill': 'short-video', // TikTok (Asia build)
  'com.google.android.youtube': 'short-video',
  'com.snapchat.android': 'short-video',
  // language
  'com.duolingo': 'language',
  'com.babbel.mobile.android.en': 'language',
  'com.memrise.android.memrisecompanion': 'language',
  'com.busuu.android.enc': 'language',
  // fitness
  'com.strava': 'fitness',
  'com.nike.plusgps': 'fitness',
  'com.adidas.app': 'fitness',
  'com.myfitnesspal.android': 'fitness',
  'com.google.android.apps.fitness': 'fitness',
  // music
  'com.spotify.music': 'music',
  'com.google.android.apps.youtube.music': 'music',
  'deezer.android.app': 'music',
  'com.shazam.android': 'music',
  'com.soundcloud.android': 'music',
  // creative
  'com.pinterest': 'creative',
  'com.canva.editor': 'creative',
  'com.adobe.psmobile': 'creative',
  // video / streaming
  'com.netflix.mediaclient': 'video',
  'com.hbo.hbonow': 'video',
  'com.disney.disneyplus': 'video',
  'com.amazon.avod.thirdpartyclient': 'video',
  'tv.twitch.android.app': 'video',
  // photo / social
  'com.instagram.android': 'photo',
  'com.vsco.cam': 'photo',
  'com.facebook.katana': 'photo',
  // games
  'com.mojang.minecraftpe': 'games',
  'com.roblox.client': 'games',
  'com.activision.callofduty.shooter': 'games',
  'com.tencent.ig': 'games', // PUBG Mobile
  'com.dts.freefireth': 'games',
  'com.innersloth.spacemafia': 'games', // Among Us
  'com.chess': 'games',
  'com.miniclip.eightballpool': 'games',
};

/** Package prefixes of publishers that only ship games. Must end with a dot. */
const GAME_VENDOR_PREFIXES = [
  'com.supercell.',
  'com.king.',
  'com.mojang.',
  'com.ea.game.',
  'com.gameloft.',
  'com.rovio.',
  'com.miniclip.',
  'com.playrix.',
  'com.kiloo.',
  'com.halfbrick.',
] as const;

/** Category for an Android package name, or null when unknown. */
export function categoryForPackage(packageName: string): AppCategory | null {
  const pkg = packageName.trim().toLowerCase();
  if (!pkg) return null;
  const exact = CATEGORY_BY_PACKAGE[pkg];
  if (exact) return exact;
  if (GAME_VENDOR_PREFIXES.some((prefix) => pkg.startsWith(prefix))) return 'games';
  return null;
}

/** Unique categories present in both package lists, ordered by first appearance in `a`. */
export function sharedCategories(a: readonly string[], b: readonly string[]): AppCategory[] {
  const inB = new Set(b.map(categoryForPackage).filter((c): c is AppCategory => c !== null));
  const result: AppCategory[] = [];
  for (const pkg of a) {
    const category = categoryForPackage(pkg);
    if (category && inB.has(category) && !result.includes(category)) result.push(category);
  }
  return result;
}
