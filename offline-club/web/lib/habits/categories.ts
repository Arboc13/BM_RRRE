/**
 * The five phone-habit categories from the agreed feature list, and how an app gets one.
 * The Android collector sends ApplicationInfo.category (game, social, video, audio, ...);
 * apps Android files badly (TikTok, Reels, Shorts) get a category from our own list.
 */

export const HABIT_CATEGORIES = ['games', 'social', 'short-video', 'streaming', 'music'] as const;
export type HabitCategory = (typeof HABIT_CATEGORIES)[number];

export const HABIT_CATEGORY_LABELS: Record<HabitCategory, string> = {
  games: 'Jocuri',
  social: 'Social media',
  'short-video': 'Video scurt',
  streaming: 'Streaming',
  music: 'Muzică și podcasturi',
};

/** Known apps whose Android category is missing or misleading. */
export const APP_OVERRIDES: Readonly<Record<string, HabitCategory>> = {
  'com.zhiliaoapp.musically': 'short-video', // TikTok
  'com.ss.android.ugc.trill': 'short-video', // TikTok (some regions)
  'com.instagram.android': 'social',
  'com.facebook.katana': 'social',
  'com.snapchat.android': 'social',
  'com.twitter.android': 'social',
  'com.reddit.frontpage': 'social',
  'com.whatsapp': 'social',
  'com.discord': 'social',
  'com.google.android.youtube': 'streaming',
  'com.netflix.mediaclient': 'streaming',
  'com.disney.disneyplus': 'streaming',
  'com.hbo.hbonow': 'streaming',
  'tv.twitch.android.app': 'streaming',
  'com.spotify.music': 'music',
  'com.google.android.apps.youtube.music': 'music',
  'com.apple.android.music': 'music',
};

/** Android ApplicationInfo.category names (as the collector sends them, lower case). */
const ANDROID_CATEGORIES: Readonly<Record<string, HabitCategory>> = {
  game: 'games',
  games: 'games',
  social: 'social',
  video: 'streaming',
  streaming: 'streaming',
  audio: 'music',
  music: 'music',
  'short-video': 'short-video',
};

/** The habit category of an app, or null when it is not one we turn into activities (maps, email, ...). */
export function habitCategoryOf(appPackage: string, androidCategory?: string | null): HabitCategory | null {
  const override = APP_OVERRIDES[appPackage];
  if (override) return override;
  if (!androidCategory) return null;
  return ANDROID_CATEGORIES[androidCategory.trim().toLowerCase()] ?? null;
}
