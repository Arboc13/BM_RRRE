import { MAX_DISTANCE_KM, distanceKm, hobbySimilarity } from './components';
import type { Candidate, Group, LatLng, UserProfile } from './types';

export const DEFAULT_AGE_RANGE = 5;
export const MIN_AGE = 18;

/** Distance to the viewer: precomputed if given, else from locations, else Infinity (unknown). */
export function resolveDistance(viewer: UserProfile, target: { distanceKm?: number; location?: LatLng }): number {
  if (target.distanceKm !== undefined) return target.distanceKm;
  if (viewer.location && target.location) return distanceKm(viewer.location, target.location);
  return Infinity;
}

const sharesHobby = (a: string[], b: string[]): boolean => hobbySimilarity(a, b) > 0;

/** Step 1 of the algorithm for 1:1 suggestions. */
export function isEligibleCandidate(viewer: UserProfile, c: Candidate): boolean {
  const range = viewer.ageRange ?? DEFAULT_AGE_RANGE;
  const rel = c.relation ?? {};
  if (c.id === viewer.id || !c.faceVerified) return false;
  if (resolveDistance(viewer, c) > MAX_DISTANCE_KM) return false;
  if (c.age < MIN_AGE || Math.abs(c.age - viewer.age) > range) return false;
  if (rel.friend || rel.blocked || rel.declinedWithin30Days) return false;
  if (!sharesHobby(viewer.hobbies, c.hobbies)) return false;
  // Same-gender filter is honoured on both sides.
  if ((viewer.sameGenderOnly || c.sameGenderOnly) && c.gender !== viewer.gender) return false;
  return true;
}

/** Step 1 for groups: distance, shared hobby, women-only and same-gender rules. */
export function isEligibleGroup(viewer: UserProfile, g: Group): boolean {
  if (resolveDistance(viewer, g) > MAX_DISTANCE_KM) return false;
  if (!sharesHobby(viewer.hobbies, g.hobbies)) return false;
  if (g.womenOnly && viewer.gender !== 'female') return false;
  if (viewer.sameGenderOnly && g.members.some((m) => m.gender !== viewer.gender)) return false;
  return true;
}

export const filterCandidates = (viewer: UserProfile, cs: Candidate[]): Candidate[] =>
  cs.filter((c) => isEligibleCandidate(viewer, c));

export const filterGroups = (viewer: UserProfile, gs: Group[]): Group[] =>
  gs.filter((g) => isEligibleGroup(viewer, g));
