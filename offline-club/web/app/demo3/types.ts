export type Stage = 'open' | 'joined' | 'confirmed' | 'checkin' | 'verified' | 'cancelled';

export interface ChatMessage {
  from: string;
  text: string;
}

/** What Andrei has done with one activity in this demo session. */
export interface ActivityState {
  stage: Stage;
  /** People the demo added with "se înscrie cineva". */
  extraIds: string[];
  messages: ChatMessage[];
  /** Impression tags Andrei gave, by person. */
  tags: Record<string, string[]>;
  reinvited: boolean;
}

export const initialActivityState = (): ActivityState => ({ stage: 'open', extraIds: [], messages: [], tags: {}, reinvited: false });

export interface ActivityActions {
  join: () => void;
  addPerson: () => void;
  cancel: () => void;
  arrive: () => void;
  /** Returns false when the code is wrong. */
  verify: (code: string) => boolean;
  toggleTag: (personId: string, tag: string) => void;
  addFriend: (personId: string) => void;
  report: (personId: string) => void;
  reinvite: () => void;
  send: (text: string) => void;
  next: () => void;
}
