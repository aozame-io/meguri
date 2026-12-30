/** What begins a move or a deed while a drawing is tried as a prototype. Left out, it is a press. */
import type { ModeId, StyleId, ThingId } from './brands';
export const HAND_CUES = ['hover', 'enter', 'leave', 'hold', 'down', 'up', 'drag'] as const;
export const CUES = [...HAND_CUES, 'key', 'wait', 'moment', 'end'] as const;
export type CueName = (typeof CUES)[number];
/**
 * `hover` and `hold` last as long as the pointer is over it or pressed, and then all is as before. The others stay:
 * `enter` and `leave` when the pointer comes or goes, `down` and `up` with the button or finger, `drag` when it is
 * pulled, `key` with a key of the keyboard, and `wait` a while after the screen came. `moment` and `end` are those of the
 * video that it begins at.
 */
export type Trigger =
  | { readonly on: (typeof HAND_CUES)[number] }
  /**
   * The key as the browser names it: `Enter`, `ArrowRight`, `a`, also with others that are held: `Ctrl+Shift+K`. ⌘ counts as
   * Ctrl. `Pad A` is a button of a game controller.
   */
  | { readonly on: 'key'; readonly key: string }
  /** In milliseconds. */
  | { readonly on: 'wait'; readonly time: number }
  /** When the video comes to that time, in milliseconds. */
  | { readonly on: 'moment'; readonly time: number }
  | { readonly on: 'end' };
/** Whether it begins without a hand at a place of the screen. */
export const isUnheld = (trigger: Trigger | undefined): boolean =>
  trigger !== undefined && !HAND_CUES.some((on) => on === trigger.on);

type Pressed = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;
/** The key that was pressed, with those that are held, as a trigger has it. */
export function pressOf({ key, code, ctrlKey, metaKey, altKey, shiftKey }: Pressed): string {
  const isHeld = ctrlKey || metaKey || altKey;
  // With them a letter can be another one, or a sign
  const own = isHeld ? /^(?:Key|Digit)(?<sign>.)$/u.exec(code)?.groups?.['sign'] : undefined;
  return [
    ...(ctrlKey || metaKey ? ['Ctrl'] : []),
    ...(altKey ? ['Alt'] : []),
    // A sign or a large letter says it by itself
    ...(shiftKey && (isHeld || key.length > 1) ? ['Shift'] : []),
    own ?? key,
  ].join('+');
}

export const WAIT_TIME = 800;
/** A screen that would go at once is never seen, and two of them would go around without an end. */
export const SHORTEST_WAIT = 100;
export const LONGEST_WAIT = 60_000;
export const soundWait = (time: number): number =>
  Math.min(LONGEST_WAIT, Math.max(SHORTEST_WAIT, Math.round(time)));
/** The one that a kind begins with in the panel. */
export function triggerFor(on: CueName): Trigger {
  if (on === 'key') return { on, key: 'Enter' };
  if (on === 'moment') return { on, time: 1000 };
  return on === 'wait' ? { on, time: WAIT_TIME } : { on };
}
/** A time in a video, or by how much it is left out. */
export const LONGEST_FILM = 10 * 60 * 60 * 1000;
export const soundMoment = (time: number): number =>
  Math.min(LONGEST_FILM, Math.max(0, Math.round(time)));

/** What a style can be: words, a number, on or off, a color. */
export type Worth = string | number | boolean;
export const CHECKS = ['is', 'isNot', 'more', 'less'] as const;
/** What a style has to be. */
export type Compared = {
  /** The id of the style. */
  readonly style: StyleId;
  readonly how: (typeof CHECKS)[number];
  readonly than: Worth;
};
/**
 * What has to be so for something to happen: of one style, or a whole condition, as `term.ts` reads it. One of a style that
 * is gone always holds.
 */
export type Check = Compared | { readonly term: string };
/** Something that gives a style another value, for as long as the screens are tried. */
export type Setting =
  | { readonly does: 'set'; readonly style: StyleId; readonly to: Worth }
  /** Makes a number so much larger, or smaller. */
  | { readonly does: 'add'; readonly style: StyleId; readonly by: number }
  /** Gives it what a term is worth, as `term.ts` reads it. */
  | { readonly does: 'work'; readonly style: StyleId; readonly term: string }
  /** Turns a switch on or off. */
  | { readonly does: 'turn'; readonly style: StyleId }
  /** Shows all in a mode, or as it is without one. */
  | { readonly does: 'mode'; readonly mode: ModeId | undefined };
/** What is done with a video: `to` goes to a time in it, and `by` goes on so far, or back. */
export const FILM_ACTS = [
  'playOrPause',
  'play',
  'pause',
  'muteOrNot',
  'mute',
  'unmute',
  'to',
  'by',
] as const;
export type FilmAct = {
  readonly does: 'film';
  readonly how: (typeof FILM_ACTS)[number];
  /** The id of the shape that has it. Left out, or with one that is not there, it is each video on the screen. */
  readonly film?: ThingId | undefined;
  /** In milliseconds, for `to` and `by`. */
  readonly time?: number | undefined;
};
/** What a shape does by itself while the screens are tried, without a line that leads anywhere. */
export type Deed = {
  readonly trigger?: Trigger | undefined;
  readonly when?: Check | undefined;
} & (
  | Setting
  /** Goes to the screen before, or takes away what lies on it. */
  | { readonly does: 'back' }
  | FilmAct
);
export const DEEDS = ['back', 'set', 'work', 'add', 'turn', 'mode', 'film'] as const;
