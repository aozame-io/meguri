/** What the window and the program say to each other: one line of JSON for each. The other side is `host/src/talk.rs`. */
import type { Word } from './page/nodes';

/** The keys that are held. */
export type Held = {
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
};
/** Where the pointer is, and on which element. */
type Spot = Held & { readonly x: number; readonly y: number; readonly on: number };
export type Pressed = Spot & {
  readonly type: 'down' | 'move' | 'up';
  /** As in a browser: `0` the left one, `1` the middle one, `2` the right one. */
  readonly button: number;
  /** `2` for the second of a double click. */
  readonly clicks: number;
};

/** What the window tells. */
export type Told =
  | { readonly type: 'size'; readonly width: number; readonly height: number }
  | Pressed
  | (Spot & { readonly type: 'wheel'; readonly dx: number; readonly dy: number })
  | (Held & { readonly type: 'key' | 'keyup'; readonly key: string; readonly code: string })
  | { readonly type: 'blur' | 'leave' | 'close' }
  /** The program was begun with a file, or one was dropped on it. */
  | { readonly type: 'open'; readonly path: string }
  /** The file that was asked for; `null` when none was chosen. */
  | { readonly type: 'chosen'; readonly path: string | null }
  | { readonly type: 'answer'; readonly yes: boolean }
  | { readonly type: 'paste'; readonly text: string }
  | { readonly type: 'saved'; readonly yes: boolean };

/** How parts look that have no look of their own: the names and values are those of CSS. */
export type Rule = {
  /** Classes and attributes, also of what lies around: `.over[data-tool="pen"] [data-part="handle"]`. */
  readonly on: string;
  readonly set: Readonly<Record<string, string>>;
};
export type FileKind = { readonly name: string; readonly extensions: readonly string[] };
export type Question = {
  readonly title: string;
  readonly text: string;
  readonly yes: string;
  readonly no: string;
};

/** What the window is asked to do. */
export type Asked =
  | Word
  /** The element that fills the window. */
  | readonly ['root', id: number]
  | readonly ['rules', rules: readonly Rule[]]
  | readonly ['title', name: string]
  | readonly ['choose', what: 'open' | 'save', name: string, kinds: readonly FileKind[]]
  | readonly ['ask', question: Question]
  | readonly ['warn', title: string, text: string]
  | readonly ['copy', text: string]
  | readonly ['paste']
  | readonly ['visit', address: string]
  /** Of a page over which the window draws (`over.ts`): where the drawing is, what lies over it, and how dark it is. */
  | readonly ['place', place: readonly number[]]
  | readonly ['over', patches: readonly (readonly number[])[]]
  | readonly ['veil', veil: number]
  /** The page had the pointer where the drawing is: its place there, and how far the wheel went. */
  | readonly ['pointer', kind: string, button: number, at: readonly number[], held: Held]
  /** The text for the file that the window was begun with. */
  | readonly ['save', text: string]
  /** What was told last has been dealt with. */
  | readonly ['done']
  | readonly ['quit'];
