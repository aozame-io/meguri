/** What the window around the editor is told of the drawing that is open, and what it can ask for. */
import type { Diagram } from 'meguri/preact';

import type { Failure } from './failure';
import type { Outside } from './outside';
import type { Given, Past } from './past';
import type { FileHandle } from './platform';
import type { Entry } from './shelf';

/** What the reader is asked before something is lost. */
type Question = {
  /** `leftover`: a file is opened again that has changes which were never saved. */
  kind: 'discard' | 'overwrite' | 'leftover';
  yes: () => void;
  /** The way on that loses nothing. */
  instead?: () => void;
};

/** The earlier states, the link with the drawing in it, files that are only looked at, or the project in the folder. */
export type Over = 'history' | 'link' | 'files' | 'project';

export type State = {
  /** The name of the file, or the one that a drawing of the app was given. Missing for a new one. */
  readonly name: string | undefined;
  /** The drawing as it was opened. The editor keeps the edits. */
  readonly opened: Diagram;
  /** Whether `opened` is the drawing that was there, changed by another program, and what came of it. */
  readonly outside: Outside | undefined;
  /** The drawing before other programs changed it, until the reader has seen what they did. */
  readonly before: Diagram | undefined;
  /** Whether it is shown what they did. */
  readonly reviews: boolean;
  /** Whether something would be lost: it is not in its file, or not kept in the app. */
  readonly edited: boolean;
  /** Whether there is more in it than one table: a file of CSV keeps nothing else. */
  readonly isMore: boolean;
  /** What of its workbook of Excel is not in it. */
  readonly unread: Diagram['unread'];
  /** Whether it belongs to a file. */
  readonly inFile: boolean;
  /** Whether the app has it, so that nobody has to save it. Missing until it was tried. */
  readonly kept: boolean | undefined;
  /** The row of a table that it was opened for, from 0. */
  readonly row: number | undefined;
  /** Whether it came with a link (link.ts). It is a copy, and with the first change one of the drawings of the app. */
  readonly fromLink: boolean;
  /** Its id in the list. Missing for a new one with nothing in it, and while the list is shown. */
  readonly current: string | undefined;
  /** Whether the list is shown in place of the drawing. */
  readonly atList: boolean;
  /** What is shown over the drawing. */
  readonly over: Over | undefined;
  /** A file that is looked at by itself, such as a PDF. Else it is the open folder. */
  readonly alone: File | undefined;
  /** What is in the list, the last one first. */
  readonly entries: readonly Entry[];
  readonly question: Question | undefined;
  readonly failed: Failure | undefined;
};

/** A drawing that was just begun. */
export const stateOf = (opened: Diagram, kept: false | undefined): State => ({
  name: undefined,
  opened,
  outside: undefined,
  before: undefined,
  reviews: false,
  edited: false,
  isMore: false,
  unread: undefined,
  inFile: false,
  kept,
  row: undefined,
  fromLink: false,
  current: undefined,
  atList: false,
  over: undefined,
  alone: undefined,
  entries: [],
  question: undefined,
  failed: undefined,
});

export type Session = {
  state: () => State;
  /** Calls this with every new state from now on. */
  watch: (listener: (state: State) => void) => void;
  /** The editor has another drawing now. */
  edit: (diagram: Diagram) => void;
  create: () => void;
  open: () => void;
  /** Goes on with a drawing of the list, and shows something over it if that was asked for. */
  resume: (id: string, view?: Over) => void;
  /** Shows something over the drawing, or only the drawing again. */
  lay: (over: Over | undefined) => void;
  /** The drawing as its file would have it now. */
  text: () => string;
  /** The same for others. */
  given: () => Promise<Given>;
  past: () => Promise<Past>;
  readVersion: (key: string) => Promise<Diagram>;
  /** The drawing is as it was then. How it is now comes into the history. */
  restore: (diagram: Diagram) => Promise<void>;
  /** Opens the file the app was started with, or one that was found. `row`: the one to go to in a table. */
  launch: (handle: FileHandle, row?: number) => void;
  /** Opens the drawing of a link, by what is behind its `#`. Ends when it is there, or when the reader is asked something. */
  follow: (hash: string) => Promise<void>;
  save: () => Promise<void>;
  saveAs: () => Promise<void>;
  /** Gives a drawing of the app a name. That of a file is its own. */
  rename: (name: string) => void;
  /** Leaves the drawing for the list. */
  list: () => void;
  /** Reads the list again: another window may have changed it. */
  refresh: () => Promise<void>;
  /** Brings in what another program did to the file. */
  look: () => Promise<void>;
  /** Shows what other programs changed, or takes it as seen. */
  review: (shown: boolean) => void;
  answer: (yes: boolean) => void;
  /** Takes the way on that loses nothing. */
  instead: () => void;
  /** Keeps the drawing at once: the app may be ended any moment. */
  keep: () => Promise<boolean>;
  /** Goes on with this drawing or, if so `asked`, with the last one. Else it shows the list if there is something in it. */
  start: (id?: string, asked?: 'last') => Promise<void>;
  /** Shows a message about what did not work. */
  say: (failed: Failure) => void;
  /** Takes the message about a file away. */
  dismiss: () => void;
};

/** Only the drawing is shown. */
export const UNCOVERED = { over: undefined, alone: undefined } as const;

/** What a session shows, what it does with the answer to a question, and when the reader looks at what came from outside. */
export const answersOf = (state: () => State, set: (next: Partial<State>) => void) => ({
  lay: (over: Over | undefined): void => set({ over, alone: undefined }),
  say: (failed: Failure): void => set({ failed }),
  dismiss: (): void => set({ failed: undefined }),
  review(shown: boolean): void {
    set(shown ? { reviews: true } : { reviews: false, before: undefined });
  },
  answer(yes: boolean): void {
    const { question } = state();
    if (question === undefined) return;
    set({ question: undefined });
    if (yes) question.yes();
  },
  instead(): void {
    const { question } = state();
    set({ question: undefined });
    question?.instead?.();
  },
});
