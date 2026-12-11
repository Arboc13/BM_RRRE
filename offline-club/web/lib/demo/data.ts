/**
 * Fake data for the /demo page. Ana, Bogdan, Diana and Cristi come from the
 * spec example ("Exemplu: ce vede Ana"); everyone else is invented.
 * Usage keys are Android package names so lib/templates can map them.
 */
import type { Candidate, Group, GroupMember, HourlyProfile, UserProfile } from '@/lib/scoring';

export const TIKTOK = 'com.zhiliaoapp.musically';
export const INSTAGRAM = 'com.instagram.android';
export const YOUTUBE = 'com.google.android.youtube';
export const STRAVA = 'com.strava';
export const DUOLINGO = 'com.duolingo';
export const SPOTIFY = 'com.spotify.music';
export const PINTEREST = 'com.pinterest';
export const NETFLIX = 'com.netflix.mediaclient';
export const ROBLOX = 'com.roblox.client';

export const APP_LABELS: Record<string, string> = {
  [TIKTOK]: 'TikTok',
  [INSTAGRAM]: 'Instagram',
  [YOUTUBE]: 'YouTube',
  [STRAVA]: 'Strava',
  [DUOLINGO]: 'Duolingo',
  [SPOTIFY]: 'Spotify',
  [PINTEREST]: 'Pinterest',
  [NETFLIX]: 'Netflix',
  [ROBLOX]: 'Roblox',
};

export const HOBBY_LABELS: Record<string, string> = {
  alergare: 'alergare',
  sah: 'șah',
  fotografie: 'fotografie',
  gaming: 'gaming',
  citit: 'citit',
  film: 'film',
  muzica: 'muzică',
  desen: 'desen',
  drumetii: 'drumeții',
};

/** [package, fromHour, toHour (exclusive, may wrap past midnight), minutes per hour] */
type Span = [string, number, number, number];

export function usage(...spans: Span[]): HourlyProfile {
  const out: HourlyProfile = {};
  for (const [app, from, to, minutes] of spans) {
    const row = out[app] ?? new Array<number>(24).fill(0);
    for (let h = from; h !== to % 24; h = (h + 1) % 24) row[h] += minutes;
    out[app] = row;
  }
  return out;
}

export interface DemoPerson extends Candidate {
  name: string;
  /** Both sides allowed showing the shared habit on the card. */
  shareHabits: boolean;
}

export interface DemoGroup extends Group {
  name: string;
  description: string;
}

export const ANA: UserProfile = {
  id: 'ana',
  age: 20,
  gender: 'female',
  hobbies: ['alergare', 'sah', 'fotografie'],
  faceVerified: true,
  trustScore: 45,
  usage: usage([TIKTOK, 22, 0, 50], [INSTAGRAM, 13, 14, 20], [SPOTIFY, 8, 9, 15]),
  dailyMinutesNow: 270,
  baselineDailyMinutes: 300,
  socialStyle: 'middle',
};

type PersonInput = Omit<DemoPerson, 'faceVerified' | 'shareHabits'> & Partial<Pick<DemoPerson, 'faceVerified' | 'shareHabits'>>;
const person = (p: PersonInput): DemoPerson => ({ faceVerified: true, shareHabits: true, ...p });

export const PEOPLE: DemoPerson[] = [
  person({ id: 'bogdan', name: 'Bogdan', age: 21, gender: 'male', hobbies: ['alergare', 'sah'], trustScore: 50, distanceKm: 3,
    usage: usage([TIKTOK, 22, 0, 45], [STRAVA, 7, 8, 15]), dailyMinutesNow: 270, baselineDailyMinutes: 360 }),
  person({ id: 'diana', name: 'Diana', age: 22, gender: 'female', hobbies: ['fotografie'], trustScore: 100, distanceKm: 15,
    usage: usage([INSTAGRAM, 18, 19, 40], [PINTEREST, 20, 21, 30]), dailyMinutesNow: 90, baselineDailyMinutes: 100 }),
  person({ id: 'cristi', name: 'Cristi', age: 19, gender: 'male', hobbies: ['alergare', 'sah', 'fotografie', 'gaming'], trustScore: 30, distanceKm: 2,
    usage: usage([YOUTUBE, 7, 12, 50], [ROBLOX, 14, 18, 40]), dailyMinutesNow: 420, baselineDailyMinutes: 420 }),
  person({ id: 'ioana', name: 'Ioana', age: 20, gender: 'female', hobbies: ['alergare', 'citit'], trustScore: 65, distanceKm: 4,
    usage: usage([TIKTOK, 21, 23, 40], [DUOLINGO, 8, 9, 15]), dailyMinutesNow: 200, baselineDailyMinutes: 260 }),
  person({ id: 'mihai', name: 'Mihai', age: 23, gender: 'male', hobbies: ['sah', 'gaming'], trustScore: 40, distanceKm: 6,
    usage: usage([ROBLOX, 20, 23, 50], [YOUTUBE, 23, 1, 30]), dailyMinutesNow: 330, baselineDailyMinutes: 360 }),
  person({ id: 'andreea', name: 'Andreea', age: 19, gender: 'female', hobbies: ['fotografie', 'desen'], trustScore: 88, distanceKm: 8,
    usage: usage([PINTEREST, 21, 23, 35], [INSTAGRAM, 22, 0, 30]), dailyMinutesNow: 180, baselineDailyMinutes: 240 }),
  person({ id: 'radu', name: 'Radu', age: 24, gender: 'male', hobbies: ['alergare', 'drumetii'], trustScore: 72, distanceKm: 11,
    usage: usage([STRAVA, 6, 7, 25], [SPOTIFY, 7, 9, 20]), dailyMinutesNow: 100, baselineDailyMinutes: 110 }),
  person({ id: 'elena', name: 'Elena', age: 21, gender: 'female', hobbies: ['sah', 'citit', 'film'], trustScore: 35, distanceKm: 5,
    usage: usage([NETFLIX, 21, 0, 40], [TIKTOK, 23, 1, 30]), dailyMinutesNow: 300, baselineDailyMinutes: 300 }),
  person({ id: 'vlad', name: 'Vlad', age: 18, gender: 'male', hobbies: ['fotografie', 'muzica'], trustScore: 30, distanceKm: 9,
    usage: usage([SPOTIFY, 16, 19, 30], [INSTAGRAM, 22, 23, 40]), dailyMinutesNow: 220, baselineDailyMinutes: 250 }),
  person({ id: 'sara', name: 'Sara', age: 22, gender: 'female', hobbies: ['alergare', 'fotografie'], trustScore: 55, distanceKm: 13,
    usage: usage([TIKTOK, 22, 0, 35], [STRAVA, 18, 19, 20]), dailyMinutesNow: 210, baselineDailyMinutes: 280 }),
  person({ id: 'tudor', name: 'Tudor', age: 20, gender: 'male', hobbies: ['sah'], trustScore: 30, distanceKm: 1,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  person({ id: 'maria', name: 'Maria', age: 23, gender: 'female', hobbies: ['citit', 'alergare'], trustScore: 60, distanceKm: 17,
    usage: usage([DUOLINGO, 7, 8, 20], [YOUTUBE, 19, 21, 30]), dailyMinutesNow: 160, baselineDailyMinutes: 200, shareHabits: false }),
  // Filtered out (see FILTER_REASONS): unverified, too far, blocked, no shared hobby, outside age range.
  person({ id: 'george', name: 'George', age: 21, gender: 'male', hobbies: ['sah'], trustScore: 0, distanceKm: 2, faceVerified: false,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  person({ id: 'alex', name: 'Alex', age: 22, gender: 'male', hobbies: ['alergare'], trustScore: 60, distanceKm: 26,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  person({ id: 'dan', name: 'Dan', age: 20, gender: 'male', hobbies: ['fotografie'], trustScore: 40, distanceKm: 3, relation: { blocked: true },
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  person({ id: 'irina', name: 'Irina', age: 21, gender: 'female', hobbies: ['gaming', 'film'], trustScore: 50, distanceKm: 4,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  person({ id: 'paul', name: 'Paul', age: 29, gender: 'male', hobbies: ['sah'], trustScore: 80, distanceKm: 5,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
];

const m = (gender: GroupMember['gender'], trustScore: number, u: HourlyProfile | null, now: number | null, base: number | null): GroupMember =>
  ({ gender, trustScore, usage: u, dailyMinutesNow: now, baselineDailyMinutes: base });

const lateTikTok = usage([TIKTOK, 22, 0, 40]);
const morning = usage([STRAVA, 7, 8, 20], [SPOTIFY, 8, 9, 20]);
const evening = usage([INSTAGRAM, 19, 21, 30]);

export const GROUPS: DemoGroup[] = [
  { id: 'g-sah-pauza', name: 'Șah în pauză', description: 'Partide scurte între cursuri, la cafeneaua facultății.',
    hobbies: ['sah'], maxSize: 4, quiet: true, womenOnly: false, distanceKm: 1,
    members: [m('male', 60, lateTikTok, 200, 260), m('female', 45, evening, 150, 180)] },
  { id: 'g-cafea-sah', name: 'Cafea și șah', description: 'Trei oameni, o tablă, fără grabă.',
    hobbies: ['sah', 'citit'], maxSize: 3, quiet: true, womenOnly: false, distanceKm: 4,
    members: [m('female', 70, evening, 120, 150)] },
  { id: 'g-foto-walk', name: 'Plimbare foto prin centru', description: 'Mergem încet, fotografiem, ne oprim la un ceai.',
    hobbies: ['fotografie'], maxSize: 4, quiet: true, womenOnly: false, distanceKm: 3,
    members: [m('female', 80, lateTikTok, 240, 300), m('male', 50, evening, 180, 200)] },
  { id: 'g-fete-alearga', name: 'Fete care aleargă', description: 'Grup doar pentru femei. 5 km în parc, ritm de conversație.',
    hobbies: ['alergare'], maxSize: 8, quiet: false, womenOnly: true, distanceKm: 2,
    members: [m('female', 75, morning, 110, 150), m('female', 60, lateTikTok, 260, 300), m('female', 90, morning, 90, 100)] },
  { id: 'g-5k', name: 'Alergare 5K sâmbăta', description: 'Pornim la 9:00 de la intrarea în parc, toate nivelurile.',
    hobbies: ['alergare'], maxSize: 12, quiet: false, womenOnly: false, distanceKm: 6,
    members: [m('male', 55, morning, 140, 160), m('female', 65, evening, 200, 230), m('male', 40, lateTikTok, 300, 330)] },
  { id: 'g-turneu-sah', name: 'Turneu de șah rapid', description: 'Joi seara, 16 jucători, partide de 10 minute.',
    hobbies: ['sah'], maxSize: 16, quiet: false, womenOnly: false, distanceKm: 7,
    members: [m('male', 85, lateTikTok, 280, 320), m('male', 50, evening, 160, 160)] },
  { id: 'g-board', name: 'Board games și șah', description: 'Seară de jocuri de masă pentru cei care stau mult pe jocuri.',
    hobbies: ['sah', 'gaming'], maxSize: 8, quiet: false, womenOnly: false, distanceKm: 5,
    members: [m('male', 45, usage([ROBLOX, 20, 23, 50]), 330, 380), m('female', 55, lateTikTok, 240, 260)] },
  { id: 'g-film-foto', name: 'Atelier de fotografie pe film', description: 'Developăm împreună role vechi, o dată pe săptămână.',
    hobbies: ['fotografie', 'desen'], maxSize: 6, quiet: false, womenOnly: false, distanceKm: 12,
    members: [m('female', 70, evening, 150, 180)] },
];
