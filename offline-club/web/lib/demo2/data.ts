/**
 * Fake data for /demo2 (activity-first feed + hamster). Reuses the /demo personas and adds a few
 * music and chess people. Ana here also listens to Spotify in the evening, to show the
 * "Spotify -> karaoke with 3 people who have similar taste" example from the team.
 */
import type { UserProfile } from '@/lib/scoring';
import type { AppCategory } from '@/lib/templates';
import { ANA, INSTAGRAM, PEOPLE, SPOTIFY, TIKTOK, usage, type DemoPerson } from '@/lib/demo/data';

export const ANA_V2: UserProfile = {
  ...ANA,
  usage: usage([TIKTOK, 22, 0, 50], [SPOTIFY, 19, 22, 35], [INSTAGRAM, 13, 14, 20]),
};

const extra = (p: Omit<DemoPerson, 'faceVerified' | 'shareHabits'>): DemoPerson => ({ faceVerified: true, shareHabits: true, ...p });

export const EXTRA_PEOPLE: DemoPerson[] = [
  extra({ id: 'luca', name: 'Luca', age: 22, gender: 'male', hobbies: ['muzica', 'alergare'], trustScore: 58, distanceKm: 4,
    usage: usage([SPOTIFY, 19, 23, 40], [TIKTOK, 23, 0, 20]), dailyMinutesNow: 240, baselineDailyMinutes: 300 }),
  extra({ id: 'ilinca', name: 'Ilinca', age: 21, gender: 'female', hobbies: ['muzica', 'fotografie'], trustScore: 76, distanceKm: 6,
    usage: usage([SPOTIFY, 20, 22, 45], [INSTAGRAM, 21, 23, 25]), dailyMinutesNow: 200, baselineDailyMinutes: 260 }),
  extra({ id: 'stefan', name: 'Ștefan', age: 23, gender: 'male', hobbies: ['sah', 'citit'], trustScore: 64, distanceKm: 3,
    usage: null, dailyMinutesNow: null, baselineDailyMinutes: null }),
  extra({ id: 'bianca', name: 'Bianca', age: 20, gender: 'female', hobbies: ['sah', 'fotografie'], trustScore: 45, distanceKm: 5,
    usage: usage([TIKTOK, 22, 0, 30]), dailyMinutesNow: 210, baselineDailyMinutes: 240 }),
  extra({ id: 'mara', name: 'Mara', age: 20, gender: 'female', hobbies: ['muzica', 'alergare'], trustScore: 68, distanceKm: 3,
    usage: usage([SPOTIFY, 19, 22, 40], [TIKTOK, 22, 0, 40]), dailyMinutesNow: 230, baselineDailyMinutes: 290 }),
];

export const ALL_PEOPLE: DemoPerson[] = [...PEOPLE, ...EXTRA_PEOPLE];
export const personById = (id: string): DemoPerson | undefined => ALL_PEOPLE.find((p) => p.id === id);

export interface OpenActivity {
  id: string;
  templateKey: string;
  /** Optional nicer title; otherwise the template title. */
  title?: string;
  /** What the activity is "about": a hobby slug and/or an app category. */
  basis: { hobby?: string; category?: AppCategory };
  startsAt: Date;
  placeName: string;
  distanceKm: number;
  capacity: number;
  minParticipants: number;
  womenOnly?: boolean;
  participantIds: string[];
}

/** Dates are around DEMO_NOW (Saturday 12 Dec 2026). Month index 11 = December. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute);

export const ACTIVITIES: OpenActivity[] = [
  { id: 'karaoke', templateKey: 'karaoke-night', title: 'Karaoke cu oameni care ascultă ce asculți tu',
    basis: { category: 'music' }, startsAt: at(17, 20), placeName: 'Karaoke Bar, centru', distanceKm: 3,
    capacity: 4, minParticipants: 3, participantIds: ['luca', 'ilinca', 'mara'] },
  { id: 'chess-cafe', templateKey: 'chess-cafe', basis: { hobby: 'sah' }, startsAt: at(15, 18),
    placeName: 'Cafeneaua facultății', distanceKm: 1, capacity: 4, minParticipants: 2, participantIds: ['tudor', 'stefan'] },
  { id: 'running-club', templateKey: 'running-club', title: 'Alergare 5K duminică dimineața', basis: { hobby: 'alergare' },
    startsAt: at(13, 9), placeName: 'Parcul Central, intrarea principală', distanceKm: 2, capacity: 10, minParticipants: 3,
    participantIds: ['bogdan', 'radu', 'maria', 'luca'] },
  { id: 'girls-run', templateKey: 'running-club', title: 'Fete care aleargă', basis: { hobby: 'alergare' }, startsAt: at(16, 18, 30),
    placeName: 'Parcul Central', distanceKm: 2, capacity: 8, minParticipants: 3, womenOnly: true, participantIds: ['ioana', 'sara', 'maria'] },
  { id: 'easy-run', templateKey: 'running-together', title: 'Alergare ușoară de seară', basis: { hobby: 'alergare' },
    startsAt: at(15, 19), placeName: 'Malul Someșului', distanceKm: 4, capacity: 3, minParticipants: 2, participantIds: ['sara'] },
  { id: 'photo-walk', templateKey: 'photo-walk', basis: { hobby: 'fotografie', category: 'photo' }, startsAt: at(13, 15),
    placeName: 'Piața Unirii', distanceKm: 3, capacity: 5, minParticipants: 3, participantIds: ['diana', 'andreea', 'ilinca'] },
  { id: 'sunset-photo', templateKey: 'photo-walk', title: 'Fotografie la apus pe Cetățuie', basis: { hobby: 'fotografie' },
    startsAt: at(17, 16), placeName: 'Dealul Cetățuia', distanceKm: 5, capacity: 6, minParticipants: 3, participantIds: ['diana', 'bianca'] },
  { id: 'vinyl', templateKey: 'vinyl-night', basis: { category: 'music' }, startsAt: at(16, 20), placeName: 'Magazinul de viniluri',
    distanceKm: 4, capacity: 4, minParticipants: 3, participantIds: ['ilinca', 'andreea'] },
  { id: 'concert', templateKey: 'concert-night', title: 'Concert indie, mergem împreună', basis: { category: 'music' },
    startsAt: at(18, 21), placeName: 'Club de muzică live', distanceKm: 3, capacity: 8, minParticipants: 4,
    participantIds: ['luca', 'mihai', 'vlad', 'ilinca'] },
  { id: 'standup', templateKey: 'standup-comedy', title: 'Stand-up în loc de TikTok', basis: { category: 'short-video' },
    startsAt: at(18, 20, 30), placeName: 'Clubul de comedie', distanceKm: 2, capacity: 10, minParticipants: 4,
    participantIds: ['bogdan', 'elena', 'cristi', 'mihai', 'bianca'] },
  { id: 'chess-tournament', templateKey: 'chess-tournament', basis: { hobby: 'sah' }, startsAt: at(19, 11),
    placeName: 'Clubul de șah al studenților', distanceKm: 7, capacity: 16, minParticipants: 8,
    participantIds: ['mihai', 'elena', 'tudor', 'stefan', 'bianca', 'cristi'] },
  // Not shown to Ana (see filterReason): full, with a blocked person, nothing in common, too far.
  { id: 'photo-full', templateKey: 'photo-walk', title: 'Atelier foto pe film', basis: { hobby: 'fotografie' }, startsAt: at(14, 17),
    placeName: 'Atelierul de fotografie', distanceKm: 6, capacity: 3, minParticipants: 2, participantIds: ['diana', 'vlad', 'andreea'] },
  { id: 'photo-dan', templateKey: 'photo-walk', title: 'Foto prin cartierul vechi', basis: { hobby: 'fotografie' }, startsAt: at(16, 15),
    placeName: 'Cartierul vechi', distanceKm: 3, capacity: 5, minParticipants: 2, participantIds: ['dan', 'vlad'] },
  { id: 'language', templateKey: 'language-exchange-cafe', basis: { category: 'language' }, startsAt: at(14, 18),
    placeName: 'Cafeneaua din centru', distanceKm: 2, capacity: 6, minParticipants: 3, participantIds: ['ioana', 'maria'] },
  { id: 'far-hike', templateKey: 'group-hike', title: 'Drumeție în Apuseni', basis: { hobby: 'alergare' }, startsAt: at(19, 8),
    placeName: 'Apuseni', distanceKm: 70, capacity: 12, minParticipants: 5, participantIds: ['radu'] },
];
