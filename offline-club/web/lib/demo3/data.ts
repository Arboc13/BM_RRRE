/**
 * Fake data for /demo3, built from the feature list the team agreed on (12 Dec 2026).
 * Andrei and the first three activities come from the spec example ("Exemplu: ce vede Andrei"),
 * so the page reproduces its scores (0,98 / 0,71 / 0,39). Everyone else is invented.
 * Places are generic: the real list of 15–20 partner venues is still to be made.
 */

export type Category = 'games' | 'short-video' | 'social' | 'streaming' | 'music';
export type Format = 'one-on-one' | 'group';
export type Gender = 'M' | 'F';
export type SocialStyle = 'introvert' | 'middle' | 'extrovert';

export const CATEGORY_LABELS: Record<Category, string> = {
  games: 'jocuri',
  'short-video': 'video scurt',
  social: 'social media',
  streaming: 'streaming',
  music: 'muzică și podcasturi',
};

export const HOBBY_LABELS: Record<string, string> = {
  'board-games': 'board games',
  seriale: 'seriale',
  baschet: 'baschet',
  sah: 'șah',
  carti: 'jocuri de cărți',
  'ping-pong': 'ping-pong',
  film: 'film',
  improv: 'improvizație',
  limbi: 'limbi străine',
  karaoke: 'karaoke',
  fotografie: 'fotografie',
};

/** Hobbies that count as "related" (H = 0,5) to one of the user's hobbies. */
export const RELATED_HOBBIES: Record<string, string[]> = {
  'board-games': ['sah', 'carti'],
  seriale: ['film'],
  baschet: ['ping-pong'],
};

/** A habit: a category and a time window with > 45 min on average, on at least 3 days a week. */
export interface Habit {
  category: Category;
  /** 0 = Monday … 6 = Sunday. */
  days: number[];
  fromHour: number;
  /** Exclusive, may be 24. */
  toHour: number;
  avgMinutes: number;
  source: 'phone' | 'questionnaire';
}

export interface Person {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  trustScore: number;
}

export interface Me extends Person {
  city: string;
  hobbies: string[];
  style: SocialStyle;
  habits: Habit[];
  /** Minutes a day on the phone, last 14 days. */
  dailyMinutes: number;
  verifiedActivities: number;
  positiveImpressions: number;
  accountOlderThan30Days: boolean;
  /** Minutes of old habit replaced with real activities, before today. */
  minutesWon: number;
  questionnaire: { question: string; answer: string }[];
}

export const ANDREI: Me = {
  id: 'andrei',
  name: 'Andrei',
  age: 20,
  gender: 'M',
  trustScore: 31,
  city: 'Cluj-Napoca',
  hobbies: ['board-games', 'seriale', 'baschet'],
  style: 'middle',
  habits: [
    { category: 'games', days: [0, 1, 2, 3], fromHour: 18, toHour: 20, avgMinutes: 100, source: 'phone' },
    { category: 'short-video', days: [0, 1, 2, 3, 4, 5, 6], fromHour: 22, toHour: 24, avgMinutes: 55, source: 'phone' },
    { category: 'streaming', days: [5, 6], fromHour: 20, toHour: 22, avgMinutes: 70, source: 'questionnaire' },
  ],
  dailyMinutes: 290,
  verifiedActivities: 3,
  positiveImpressions: 2,
  accountOlderThan30Days: true,
  minutesWon: 260,
  questionnaire: [
    { question: 'Pe ce stai cel mai mult pe telefon?', answer: 'Jocuri, seara, și TikTok înainte de somn' },
    { question: 'Ce ai vrea să faci mai puțin?', answer: 'Jocuri pe telefon după cursuri' },
    { question: 'Weekendul, ce faci de obicei seara?', answer: 'Seriale pe Netflix, 1–2 ore' },
    { question: 'Hobby-uri', answer: 'board games, seriale, baschet' },
    { question: 'Stil social', answer: 'La mijloc' },
  ],
};

export const PEOPLE: Person[] = [
  { id: 'radu', name: 'Radu', age: 21, gender: 'M', trustScore: 72 },
  { id: 'ioana', name: 'Ioana', age: 20, gender: 'F', trustScore: 81 },
  { id: 'elena', name: 'Elena', age: 22, gender: 'F', trustScore: 66 },
  { id: 'mihai', name: 'Mihai', age: 23, gender: 'M', trustScore: 40 },
  { id: 'vlad', name: 'Vlad', age: 19, gender: 'M', trustScore: 25 },
  { id: 'tudor', name: 'Tudor', age: 24, gender: 'M', trustScore: 90 },
  { id: 'cristi', name: 'Cristi', age: 21, gender: 'M', trustScore: 55 },
  { id: 'stefan', name: 'Ștefan', age: 23, gender: 'M', trustScore: 64 },
  { id: 'ilinca', name: 'Ilinca', age: 21, gender: 'F', trustScore: 76 },
  { id: 'mara', name: 'Mara', age: 20, gender: 'F', trustScore: 68 },
  { id: 'diana', name: 'Diana', age: 22, gender: 'F', trustScore: 58 },
  { id: 'sara', name: 'Sara', age: 21, gender: 'F', trustScore: 88 },
  { id: 'bianca', name: 'Bianca', age: 20, gender: 'F', trustScore: 45 },
  { id: 'luca', name: 'Luca', age: 22, gender: 'M', trustScore: 58 },
  { id: 'paul', name: 'Paul', age: 22, gender: 'M', trustScore: 61 },
  { id: 'george', name: 'George', age: 20, gender: 'M', trustScore: 52 },
];

export const personById = (id: string): Person | undefined => PEOPLE.find((p) => p.id === id);

export interface Place {
  id: string;
  name: string;
  kind: string;
  /** Opening hours, as shown. */
  hours: string;
  distanceKm: number;
  /** Partner venues pay to be recommended; public places are free. */
  partner: boolean;
  goodFor: string[];
}

export const PLACES: Place[] = [
  { id: 'boardcafe', name: 'Cafeneaua cu jocuri', kind: 'Cafenea cu board games', hours: '10:00–24:00', distanceKm: 0.8, partner: true, goodFor: ['board games', 'jocuri de cărți'] },
  { id: 'park', name: 'Parcul Central', kind: 'Parc, mese de șah', hours: 'non-stop', distanceKm: 0.5, partner: false, goodFor: ['șah', 'plimbări'] },
  { id: 'cinema', name: 'Cinema de cartier', kind: 'Cinema cu sală de discuții', hours: '14:00–24:00', distanceKm: 2, partner: true, goodFor: ['seri de film'] },
  { id: 'cafe', name: 'Cafeneaua facultății', kind: 'Cafenea', hours: '08:00–22:00', distanceKm: 0.3, partner: true, goodFor: ['cafea și conversație', 'jocuri de cărți'] },
  { id: 'pingpong', name: 'Sala de ping-pong', kind: 'Sală de sport', hours: '12:00–23:00', distanceKm: 1.5, partner: true, goodFor: ['ping-pong'] },
  { id: 'gym', name: 'Sala de sport a facultății', kind: 'Sală de sport', hours: '07:00–24:00', distanceKm: 1.2, partner: false, goodFor: ['baschet', 'volei'] },
  { id: 'theatre', name: 'Teatrul studențesc', kind: 'Teatru, ateliere', hours: '16:00–24:00', distanceKm: 1.8, partner: true, goodFor: ['improvizație', 'stand-up'] },
  { id: 'library', name: 'Biblioteca centrală', kind: 'Bibliotecă, sală de grup', hours: '08:00–20:00', distanceKm: 1, partner: false, goodFor: ['schimb de limbi'] },
  { id: 'karaoke', name: 'Karaoke Bar', kind: 'Bar cu karaoke', hours: '18:00–02:00', distanceKm: 2.5, partner: true, goodFor: ['karaoke'] },
  { id: 'hills', name: 'Pădurea de la marginea orașului', kind: 'Traseu de drumeție', hours: 'non-stop', distanceKm: 12, partner: false, goodFor: ['drumeții'] },
];

export const placeById = (id: string): Place => {
  const place = PLACES.find((p) => p.id === id);
  if (!place) throw new Error(`Unknown place ${id}`);
  return place;
};

export interface Activity {
  id: string;
  title: string;
  /** What it replaces on the phone. */
  category: Category;
  hobby?: string;
  format: Format;
  startsAt: Date;
  durationMin: number;
  placeId: string;
  minParticipants: number;
  maxParticipants: number;
  participantIds: string[];
  womenOnly?: boolean;
  /** Shown on the card. */
  blurb: string;
}

/** DEMO_NOW is Saturday 12 Dec 2026, 12:00. Month index 11 = December. */
export const DEMO_NOW = new Date(2026, 11, 12, 12);
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

export const ACTIVITIES: Activity[] = [
  // The three activities from the spec example.
  { id: 'board-games', title: 'Seară de board games', category: 'games', hobby: 'board-games', format: 'group',
    startsAt: at(17, 18, 30), durationMin: 90, placeId: 'boardcafe', minParticipants: 3, maxParticipants: 6,
    participantIds: ['radu', 'ioana'], blurb: 'Catan, Codenames și ce mai e pe raft. Nu trebuie să știi regulile, le învățăm acolo.' },
  { id: 'chess', title: 'Șah 1 la 1 în parc', category: 'games', hobby: 'sah', format: 'one-on-one',
    startsAt: at(15, 18), durationMin: 150, placeId: 'park', minParticipants: 2, maxParticipants: 2,
    participantIds: [], blurb: 'Câteva partide la mesele de șah din parc, apoi un ceai cald dacă e frig.' },
  { id: 'film', title: 'Seară de film, apoi discuție', category: 'streaming', hobby: 'film', format: 'group',
    startsAt: at(18, 20), durationMin: 150, placeId: 'cinema', minParticipants: 4, maxParticipants: 10,
    participantIds: ['elena', 'mihai'], blurb: 'Un film votat de grup, apoi 30 de minute de discuție în sala de alături.' },
  // Invented, to fill the 1 la 1 / group mix for every social style.
  { id: 'cards', title: 'Joc de cărți 1 la 1', category: 'games', hobby: 'carti', format: 'one-on-one',
    startsAt: at(14, 19), durationMin: 60, placeId: 'cafe', minParticipants: 2, maxParticipants: 2,
    participantIds: ['stefan'], blurb: 'Rentz sau Uno, cum vreți voi. Ștefan aduce cărțile.' },
  { id: 'basketball', title: 'Baschet 3x3 în sală', category: 'short-video', hobby: 'baschet', format: 'group',
    startsAt: at(16, 21, 30), durationMin: 90, placeId: 'gym', minParticipants: 4, maxParticipants: 6,
    participantIds: ['radu', 'tudor', 'cristi'], blurb: 'Meciuri scurte, echipele se fac pe loc. Mingea e de la sală.' },
  { id: 'ping-pong', title: 'Turneu de ping-pong', category: 'games', hobby: 'ping-pong', format: 'group',
    startsAt: at(14, 18), durationMin: 120, placeId: 'pingpong', minParticipants: 3, maxParticipants: 8,
    participantIds: ['vlad'], blurb: 'Turneu pe grupe, fiecare joacă cel puțin 4 meciuri. Paletele sunt de la sală.' },
  { id: 'board-small', title: 'Board games în patru', category: 'games', hobby: 'board-games', format: 'group',
    startsAt: at(16, 19), durationMin: 120, placeId: 'boardcafe', minParticipants: 3, maxParticipants: 4,
    participantIds: ['diana'], blurb: 'Grup mic, la o masă liniștită din spate. Bun dacă vrei ceva mai calm.' },
  { id: 'improv', title: 'Atelier de improvizație', category: 'short-video', hobby: 'improv', format: 'group',
    startsAt: at(17, 22), durationMin: 90, placeId: 'theatre', minParticipants: 3, maxParticipants: 8,
    participantIds: ['ioana'], blurb: 'Jocuri de teatru fără scenă și fără public. Râzi mai mult decât pe TikTok.' },
  { id: 'coffee', title: 'Cafea și conversație', category: 'social', format: 'one-on-one',
    startsAt: at(16, 17), durationMin: 60, placeId: 'cafe', minParticipants: 2, maxParticipants: 2,
    participantIds: ['tudor'], blurb: 'O cafea între cursuri, cu cineva din același an.' },
  { id: 'series-talk', title: 'Discuție despre seriale, în patru', category: 'streaming', hobby: 'seriale', format: 'group',
    startsAt: at(14, 20, 30), durationMin: 90, placeId: 'cafe', minParticipants: 3, maxParticipants: 4,
    participantIds: ['elena'], blurb: 'Ce ați văzut recent și ce merită început. Fără spoilere, promitem.' },
  { id: 'language', title: 'Schimb de limbi 1 la 1', category: 'social', hobby: 'limbi', format: 'one-on-one',
    startsAt: at(15, 17, 30), durationMin: 60, placeId: 'library', minParticipants: 2, maxParticipants: 2,
    participantIds: [], blurb: 'Jumătate de oră în engleză, jumătate în spaniolă.' },
  { id: 'karaoke', title: 'Karaoke', category: 'music', hobby: 'karaoke', format: 'group',
    startsAt: at(18, 21), durationMin: 120, placeId: 'karaoke', minParticipants: 3, maxParticipants: 8,
    participantIds: ['ilinca', 'mara'], blurb: 'Separat de restul barului, cu o listă de piese făcută de grup.' },
  // Not shown to Andrei (see hiddenReason).
  { id: 'photo-women', title: 'Plimbare de fotografie, doar fete', category: 'short-video', hobby: 'fotografie', format: 'group',
    startsAt: at(13, 15), durationMin: 90, placeId: 'park', minParticipants: 3, maxParticipants: 6, womenOnly: true,
    participantIds: ['sara', 'bianca'], blurb: 'Fotografie de iarnă prin parc.' },
  { id: 'ping-pong-full', title: 'Ping-pong de dimineață', category: 'games', hobby: 'ping-pong', format: 'group',
    startsAt: at(15, 9), durationMin: 60, placeId: 'pingpong', minParticipants: 3, maxParticipants: 4,
    participantIds: ['luca', 'paul', 'george', 'vlad'], blurb: 'Înainte de cursuri.' },
  { id: 'hike', title: 'Drumeție de sâmbătă', category: 'short-video', format: 'group',
    startsAt: at(19, 10), durationMin: 240, placeId: 'hills', minParticipants: 4, maxParticipants: 12,
    participantIds: ['sara', 'paul'], blurb: 'Traseu ușor, 10 km.' },
];

/** People who can "join" when the demo simulates someone else signing up. */
export const WAITLIST: string[] = ['paul', 'george', 'luca', 'sara', 'bianca', 'mara'];

/** Each participant's 4-digit code, shown to the others at the meeting. */
export function meetingCode(activityId: string, personId: string): string {
  let h = 2166136261;
  for (const ch of `${activityId}:${personId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return String(1000 + (Math.abs(h) % 9000));
}
