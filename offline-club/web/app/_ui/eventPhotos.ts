import type { ActivityCard } from "@/lib/activities";
import type { HabitCategory } from "@/lib/habits";

/* OC47: every activity shows a photo of what you will actually do. Unsplash photos (free licence, we credit the
   photographer anyway) in public/photos/events, picked by template_key, else by the habit it replaces. */

export type EventPhoto = { src: string; credit: string; position?: string };

const photo = (file: string, credit: string, position?: string): EventPhoto => ({
  src: `/photos/events/${file}.webp`,
  credit,
  position,
});

export const EVENT_PHOTOS = {
  board: photo("board", "2H Media"),
  chess: photo("chess", "Chase Clark"),
  pingpong: photo("pingpong", "Lisa Keffer"),
  gaming: photo("gaming", "Vitaly Gariev"),
  photo: photo("photo", "Vlad ION"),
  improv: photo("improv", "peter bucks", "50% 35%"),
  basketball: photo("basketball", "Lukas Janßen"),
  running: photo("running", "Greg Rosenke", "50% 60%"),
  coffee: photo("coffee", "Brooke Cagle", "50% 40%"),
  film: photo("film", "Jake Hills"),
  karaoke: photo("karaoke", "Cord Allman", "50% 30%"),
  concert: photo("concert", "Yvette de Wit"),
  hike: photo("hike", "Luke Porter"),
  bike: photo("bike", "Loris Boulinguez"),
  yoga: photo("yoga", "Vitaly Gariev"),
  cooking: photo("cooking", "Sweet Life"),
  books: photo("books", "Natalie Sierra"),
  drawing: photo("drawing", "Amélie Mourichon"),
  dance: photo("dance", "Danielle Cerullo"),
} satisfies Record<string, EventPhoto>;

type PhotoKey = keyof typeof EVENT_PHOTOS;

const BY_TEMPLATE: Record<string, PhotoKey> = {
  "board-games-night": "board",
  "card-game": "board",
  "gaming-tournament": "gaming",
  "chess-cafe": "chess",
  "chess-tournament": "chess",
  "online-chess": "chess",
  "ping-pong": "pingpong",
  "photo-walk": "photo",
  improv: "improv",
  "standup-comedy": "improv",
  basketball: "basketball",
  "gym-together": "running",
  "running-together": "running",
  "running-club": "running",
  "coffee-chat": "coffee",
  "cafe-walk": "coffee",
  "language-exchange-cafe": "coffee",
  "movie-night-discussion": "film",
  "karaoke-night": "karaoke",
  "concert-night": "concert",
  "jam-session": "concert",
  "vinyl-night": "concert",
  "group-hike": "hike",
  "nature-walk": "hike",
  "bike-ride": "bike",
  "yoga-park": "yoga",
  "cooking-class": "cooking",
  "cooking-at-home": "cooking",
  "book-club": "books",
  "reading-cafe": "books",
  "drawing-workshop": "drawing",
  "handmade-workshop": "drawing",
  "dance-class": "dance",
};

const BY_CATEGORY: Record<HabitCategory, PhotoKey> = {
  games: "board",
  social: "coffee",
  "short-video": "photo",
  streaming: "film",
  music: "concert",
};

/** The photo for an activity: by template, else by the habit it replaces, else board games. */
export function eventPhoto(card: Pick<ActivityCard, "template_key" | "category">): EventPhoto {
  const key = (card.template_key && BY_TEMPLATE[card.template_key]) || (card.category && BY_CATEGORY[card.category]) || "board";
  return EVENT_PHOTOS[key];
}
