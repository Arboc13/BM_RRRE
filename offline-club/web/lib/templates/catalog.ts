import type { AppCategory } from './categories';

export interface ActivityTemplate {
  key: string;
  title_ro: string;
  description_ro: string;
  /** Whether the template comes from the hobby list or the app-category table in the spec. */
  source: 'hobby' | 'app';
  /** Calm, low-noise variant; preferred for introverts. */
  quiet: boolean;
  groupFriendly: boolean;
  oneOnOneFriendly: boolean;
  /** Happens in a public place. Required for a first meeting with someone new. */
  isPublicPlace: boolean;
  /** Has a sensible online version (used late at night with someone new). */
  onlineFriendly: boolean;
}

type TemplateSpec = Omit<ActivityTemplate, 'isPublicPlace' | 'onlineFriendly'> &
  Partial<Pick<ActivityTemplate, 'isPublicPlace' | 'onlineFriendly'>>;

function template(spec: TemplateSpec): ActivityTemplate {
  return { isPublicPlace: true, onlineFriendly: false, ...spec };
}

export const TEMPLATES: readonly ActivityTemplate[] = [
  // From the spec table (app categories)
  template({
    key: 'gaming-tournament',
    title_ro: 'Turneu la o sală de gaming',
    description_ro: 'Un turneu prietenos la o sală de gaming din oraș.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: false, onlineFriendly: true,
  }),
  template({
    key: 'board-games-night',
    title_ro: 'Seară de board games',
    description_ro: 'Jocuri de societate la o cafenea cu board games.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'language-exchange-cafe',
    title_ro: 'Schimb de limbi la o cafea',
    description_ro: 'Vorbiți pe rând în limbile pe care le învățați, la o cafea.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true, onlineFriendly: true,
  }),
  template({
    key: 'gym-together',
    title_ro: 'Sală împreună',
    description_ro: 'Un antrenament împreună la sală.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'running-together',
    title_ro: 'Alergare împreună',
    description_ro: 'O tură de alergare prin parc, în ritmul vostru.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'concert-night',
    title_ro: 'Concert',
    description_ro: 'Un concert live într-un club sau o sală din oraș.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'karaoke-night',
    title_ro: 'Seară de karaoke',
    description_ro: 'Karaoke într-un bar, cu tot grupul.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: false,
  }),
  template({
    key: 'vinyl-night',
    title_ro: 'Seară de vinyl',
    description_ro: 'Ascultați viniluri într-un bar sau magazin de discuri.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'drawing-workshop',
    title_ro: 'Atelier de desen',
    description_ro: 'Un atelier de desen pentru începători.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'handmade-workshop',
    title_ro: 'Atelier de handmade',
    description_ro: 'Lucrați ceva cu mâinile: ceramică, bijuterii sau croșetat.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'movie-night-discussion',
    title_ro: 'Seară de film, apoi o discuție',
    description_ro: 'Un film la cinema, apoi o discuție despre el la o cafea.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true, onlineFriendly: true,
  }),
  template({
    key: 'photo-walk',
    title_ro: 'Plimbare de fotografie prin oraș',
    description_ro: 'O plimbare prin oraș cu telefonul sau aparatul foto.',
    source: 'app', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'standup-comedy',
    title_ro: 'Seară de stand-up comedy',
    description_ro: 'Un show de stand-up într-un club din oraș.',
    source: 'app', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  // Hobby-based
  template({
    key: 'chess-tournament',
    title_ro: 'Turneu de șah',
    description_ro: 'Un turneu rapid de șah la un club sau o cafenea.',
    source: 'hobby', quiet: false, groupFriendly: true, oneOnOneFriendly: false, onlineFriendly: true,
  }),
  template({
    key: 'chess-cafe',
    title_ro: 'Șah la o cafenea',
    description_ro: 'Câteva partide de șah, liniștit, la o cafenea.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: true, onlineFriendly: true,
  }),
  template({
    key: 'running-club',
    title_ro: 'Alergare cu un club',
    description_ro: 'O tură cu un club de alergare din oraș.',
    source: 'hobby', quiet: false, groupFriendly: true, oneOnOneFriendly: false,
  }),
  template({
    key: 'book-club',
    title_ro: 'Club de carte',
    description_ro: 'Discutați o carte într-un grup mic, la o ceainărie.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: false, onlineFriendly: true,
  }),
  template({
    key: 'reading-cafe',
    title_ro: 'Citit la o cafenea',
    description_ro: 'Fiecare cu cartea lui, la aceeași masă, apoi o discuție.',
    source: 'hobby', quiet: true, groupFriendly: false, oneOnOneFriendly: true,
  }),
  template({
    key: 'cooking-class',
    title_ro: 'Curs de gătit',
    description_ro: 'Un curs de gătit pentru începători.',
    source: 'hobby', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'cooking-at-home',
    title_ro: 'Gătit împreună acasă',
    description_ro: 'Gătiți o rețetă nouă împreună.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: true, isPublicPlace: false,
  }),
  template({
    key: 'group-hike',
    title_ro: 'Drumeție în grup',
    description_ro: 'O drumeție ușoară pe un traseu marcat, în grup.',
    source: 'hobby', quiet: false, groupFriendly: true, oneOnOneFriendly: false,
  }),
  template({
    key: 'nature-walk',
    title_ro: 'Plimbare în natură',
    description_ro: 'O plimbare liniștită într-un parc mare sau o pădure de lângă oraș.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'dance-class',
    title_ro: 'Curs de dans',
    description_ro: 'O lecție de dans pentru începători.',
    source: 'hobby', quiet: false, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'bike-ride',
    title_ro: 'Tură cu bicicleta',
    description_ro: 'O tură cu bicicleta pe o pistă din oraș.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  template({
    key: 'yoga-park',
    title_ro: 'Yoga în parc',
    description_ro: 'O sesiune de yoga în parc.',
    source: 'hobby', quiet: true, groupFriendly: true, oneOnOneFriendly: true,
  }),
  // Fallbacks
  template({
    key: 'cafe-walk',
    title_ro: 'Cafea și o plimbare',
    description_ro: 'O cafea la pachet și o plimbare prin centru.',
    source: 'hobby', quiet: true, groupFriendly: false, oneOnOneFriendly: true,
  }),
  template({
    key: 'online-chess',
    title_ro: 'Partidă de șah online',
    description_ro: 'O partidă de șah online, ca să vă cunoașteți înainte de o întâlnire.',
    source: 'hobby', quiet: true, groupFriendly: false, oneOnOneFriendly: true, onlineFriendly: true,
  }),
];

const BY_KEY = new Map(TEMPLATES.map((t) => [t.key, t]));

export function getTemplate(key: string): ActivityTemplate {
  const t = BY_KEY.get(key);
  if (!t) throw new Error(`Unknown activity template: ${key}`);
  return t;
}

/** Ordered: the first entry is the default, quieter variants follow. */
export const CATEGORY_TEMPLATES: Readonly<Record<AppCategory, readonly string[]>> = {
  games: ['gaming-tournament', 'board-games-night', 'chess-cafe'],
  language: ['language-exchange-cafe'],
  fitness: ['gym-together', 'running-together'],
  music: ['concert-night', 'karaoke-night', 'vinyl-night'],
  creative: ['drawing-workshop', 'handmade-workshop'],
  video: ['movie-night-discussion'],
  photo: ['photo-walk'],
  'short-video': ['standup-comedy', 'photo-walk'],
};

/** Romanian hook for the pitch line, per app category. */
export const CATEGORY_HOOKS_RO: Readonly<Record<AppCategory, string>> = {
  games: 'Stai mult pe jocuri?',
  language: 'Înveți limbi pe telefon?',
  fitness: 'Îți urmărești antrenamentele în aplicații?',
  music: 'Asculți muzică toată ziua?',
  creative: 'Îți salvezi idei pe Pinterest?',
  video: 'Te uiți mult la seriale?',
  photo: 'Stai mult pe Instagram?',
  'short-video': 'Dai mult scroll pe clipuri scurte?',
};

interface HobbyEntry {
  templates: readonly string[];
  hookRo: string;
}

/** Keys are normalized hobby names (lowercase, no diacritics, see normalizeHobby). */
const HOBBIES: Readonly<Record<string, HobbyEntry>> = {
  alergare: { templates: ['running-together', 'running-club'], hookRo: 'Vă place amândurora să alergați?' },
  sah: { templates: ['chess-tournament', 'chess-cafe'], hookRo: 'Vă place amândurora șahul?' },
  fotografie: { templates: ['photo-walk'], hookRo: 'Vă place amândurora fotografia?' },
  gaming: { templates: ['gaming-tournament', 'board-games-night', 'chess-cafe'], hookRo: 'Vă place amândurora gaming-ul?' },
  'board games': { templates: ['board-games-night', 'chess-cafe'], hookRo: 'Vă plac amândurora jocurile de societate?' },
  citit: { templates: ['book-club', 'reading-cafe'], hookRo: 'Vă place amândurora să citiți?' },
  gatit: { templates: ['cooking-class', 'cooking-at-home'], hookRo: 'Vă place amândurora să gătiți?' },
  drumetii: { templates: ['group-hike', 'nature-walk'], hookRo: 'Vă plac amândurora drumețiile?' },
  muzica: { templates: ['concert-night', 'karaoke-night', 'vinyl-night'], hookRo: 'Vă place amândurora muzica?' },
  desen: { templates: ['drawing-workshop'], hookRo: 'Vă place amândurora să desenați?' },
  handmade: { templates: ['handmade-workshop'], hookRo: 'Vă place amândurora să lucrați manual?' },
  film: { templates: ['movie-night-discussion'], hookRo: 'Vă plac amândurora filmele?' },
  'limbi straine': { templates: ['language-exchange-cafe'], hookRo: 'Învățați amândoi limbi străine?' },
  fitness: { templates: ['gym-together', 'running-together'], hookRo: 'Mergeți amândoi la sală?' },
  dans: { templates: ['dance-class'], hookRo: 'Vă place amândurora dansul?' },
  ciclism: { templates: ['bike-ride'], hookRo: 'Vă place amândurora să mergeți pe bicicletă?' },
  yoga: { templates: ['yoga-park'], hookRo: 'Faceți amândoi yoga?' },
};

export const HOBBY_TEMPLATES: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  Object.entries(HOBBIES).map(([hobby, entry]) => [hobby, entry.templates]),
);

export function hobbyHookRo(hobby: string): string | null {
  return HOBBIES[hobby]?.hookRo ?? null;
}

/** "  Șah " -> "sah". Lowercase, trimmed, diacritics removed, inner whitespace collapsed. */
export function normalizeHobby(hobby: string): string {
  return hobby
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Templates used when nothing is shared: one for a person, one for a group. */
export const FALLBACK_TEMPLATES: readonly string[] = ['cafe-walk', 'board-games-night'];

/** Last resort late at night with someone new. */
export const ONLINE_FALLBACK_TEMPLATE = 'online-chess';
