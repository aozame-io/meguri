/** What the page and the drawing say to each other, in JSON. The other side is `host/src/talk.rs`. */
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

/** What the drawing tells. */
export type Told =
  | (Spot & {
      readonly type: 'down' | 'move' | 'up';
      /** As in a browser: `0` the left one, `1` the middle one, `2` the right one. */
      readonly button: number;
      /** `2` for the second of a double click. */
      readonly clicks: number;
    })
  | (Spot & { readonly type: 'wheel'; readonly dx: number; readonly dy: number })
  | { readonly type: 'leave' };

/** How parts look that have no look of their own: the names and values are those of CSS. */
export type Rule = {
  /** Classes and attributes, also of what lies around: `.over[data-tool="pen"] [data-part="handle"]`. */
  readonly on: string;
  readonly set: Readonly<Record<string, string>>;
};

/** What the drawing is asked to do. */
export type Asked =
  /** The page has begun, perhaps anew: nothing from before is there. */
  | readonly ['begin']
  | Word
  /** The element that fills the drawing. */
  | readonly ['root', id: number]
  | readonly ['rules', rules: readonly Rule[]]
  /** Whether the theme is a dark one. */
  | readonly ['dark', isDark: boolean]
  /** Where the drawing is on the page: left, top, width and height. */
  | readonly ['place', place: readonly number[]]
  /** What of the page lies over it: left, top, width, height and how round the corners are. */
  | readonly ['over', patches: readonly (readonly number[])[]]
  /** How dark it is behind a dialog, from 0 to 1. */
  | readonly ['veil', veil: number]
  /** The page had the pointer where the drawing is: its place there, and how far the wheel went. */
  | readonly ['pointer', kind: string, button: number, at: readonly number[], held: Held]
  /** What was told last has been dealt with. */
  | readonly ['done'];
