/** Input types for the suggestion scoring module. No DB imports: callers map rows to these. */

export type Gender = 'female' | 'male' | 'other';
export type SocialStyle = 'introvert' | 'middle' | 'extrovert';

/** app name -> 24 values: average minutes spent in each hour of the day (last 7 days). */
export type HourlyProfile = Record<string, number[]>;

export interface LatLng {
  lat: number;
  lng: number;
}

/** Relation of a candidate to the viewing user. */
export interface Relation {
  friend?: boolean;
  blocked?: boolean;
  declinedWithin30Days?: boolean;
}

export interface UserProfile {
  id: string;
  age: number;
  gender: Gender;
  location?: LatLng;
  hobbies: string[];
  faceVerified: boolean;
  /** 0..100 */
  trustScore: number;
  /** null / empty for new users without data */
  usage: HourlyProfile | null;
  dailyMinutesNow: number | null;
  /** Average daily minutes in the first week; null for new users. */
  baselineDailyMinutes: number | null;
  sameGenderOnly?: boolean;
  /** Allowed age difference, default 5. */
  ageRange?: number;
  socialStyle?: SocialStyle;
}

export interface Candidate extends UserProfile {
  /** Precomputed distance to the viewer; otherwise computed from locations. */
  distanceKm?: number;
  relation?: Relation;
}

export type GroupMember = Pick<
  UserProfile,
  'gender' | 'usage' | 'trustScore' | 'dailyMinutesNow' | 'baselineDailyMinutes'
>;

export interface Group {
  id: string;
  hobbies: string[];
  maxSize: number;
  quiet: boolean;
  womenOnly: boolean;
  location?: LatLng;
  distanceKm?: number;
  /** T, P and I of a group are the averages over its members. */
  members: GroupMember[];
}

export interface Components {
  H: number;
  T: number;
  P: number;
  I: number;
  D: number;
}

export interface Scored<T> {
  item: T;
  components: Components;
  score: number;
}
