import {
  NEUTRAL,
  combineScore,
  distanceComponent,
  hobbySimilarity,
  progressScore,
  timeSimilarity,
  trustComponent,
} from './components';
import { filterCandidates, filterGroups, resolveDistance } from './filter';
import type { Candidate, Components, Group, Scored, UserProfile } from './types';

const finish = <T>(item: T, components: Components): Scored<T> => ({ item, components, score: combineScore(components) });

const mean = (xs: number[], fallback: number): number =>
  xs.length === 0 ? fallback : xs.reduce((a, b) => a + b, 0) / xs.length;

/** Score a 1:1 candidate against the viewer. */
export function scoreCandidate(viewer: UserProfile, c: Candidate): Scored<Candidate> {
  return finish(c, {
    H: hobbySimilarity(viewer.hobbies, c.hobbies),
    T: timeSimilarity(viewer.usage, c.usage),
    P: progressScore(c.dailyMinutesNow, c.baselineDailyMinutes),
    I: trustComponent(c.trustScore),
    D: distanceComponent(resolveDistance(viewer, c)),
  });
}

/** Score a group: H from the group activity, T/P/I averaged over members. */
export function scoreGroup(viewer: UserProfile, g: Group): Scored<Group> {
  return finish(g, {
    H: hobbySimilarity(viewer.hobbies, g.hobbies),
    T: mean(g.members.map((m) => timeSimilarity(viewer.usage, m.usage)), NEUTRAL),
    P: mean(g.members.map((m) => progressScore(m.dailyMinutesNow, m.baselineDailyMinutes)), NEUTRAL),
    I: mean(g.members.map((m) => trustComponent(m.trustScore)), 0),
    D: distanceComponent(resolveDistance(viewer, g)),
  });
}

const byScore = <T>(a: Scored<T>, b: Scored<T>): number => b.score - a.score;

/** Filter + score + sort descending. */
export const rankCandidates = (viewer: UserProfile, cs: Candidate[]): Scored<Candidate>[] =>
  filterCandidates(viewer, cs).map((c) => scoreCandidate(viewer, c)).sort(byScore);

export const rankGroups = (viewer: UserProfile, gs: Group[]): Scored<Group>[] =>
  filterGroups(viewer, gs).map((g) => scoreGroup(viewer, g)).sort(byScore);
