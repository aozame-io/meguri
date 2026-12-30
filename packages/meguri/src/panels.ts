import type { Stage } from '@meguri-dev/core';
import type { EditorState } from '@meguri-dev/core/internal';

/** What the panels show of the editor. A drag that is going on is not among it, so they are not drawn with it. */
export const shownOf = (state: EditorState): readonly unknown[] => {
  const {
    history,
    view,
    tool,
    fixed,
    whitePaper,
    rulers,
    bare,
    seenAs,
    nudges,
    still,
    shaping,
    piecing,
    cropping,
    blending,
    typing,
    letters,
    colorWay,
    earlier,
    time,
    records,
    runs,
  } = state;
  return [
    seenAs,
    history,
    view.scale,
    tool,
    fixed,
    whitePaper,
    rulers,
    bare,
    nudges,
    still,
    shaping,
    piecing,
    cropping,
    blending,
    typing,
    letters,
    colorWay,
    earlier,
    // While it goes on, only the timeline follows it
    runs ? undefined : time,
    records,
    runs,
  ];
};

/** Which panels stand beside the drawing. */
export type Panels = {
  shapes: boolean;
  format: boolean;
  comments: boolean;
  inspect: boolean;
  /** The text that a diagram was made of. */
  text: boolean;
  narrow: boolean;
  /** Narrow because it is low: a phone on its side. A panel goes beside the drawing there. */
  short: boolean;
  /** Panels have room beside the drawing, but not every tool has room on the one line of the bar. */
  tight: boolean;
};
export const PANELS: Panels = {
  shapes: true,
  format: true,
  comments: false,
  inspect: false,
  text: false,
  narrow: false,
  short: false,
  tight: false,
};
/** Where there is no room they lie over the drawing, and are closed at first. */
export const NARROW_PANELS: Panels = { ...PANELS, shapes: false, format: false, narrow: true };
/** Below this width there is no room, and none below this height either. */
const [NARROW, LOW] = [720, 420];
/** Below this width the bar puts what is done less often into a menu. */
const TIGHT = 1040;
/** From this width on, a low window has a panel beside the drawing. */
const BESIDE = 560;
type Room = Pick<Panels, 'narrow' | 'short' | 'tight'>;
export function roomOf({ width, height }: { width: number; height: number }): Room {
  const short = height > 0 && height < LOW && width >= BESIDE;
  const narrow = short || width < NARROW;
  return { short, narrow, tight: !narrow && width < TIGHT };
}
export const roomAround = (host: Element): Room =>
  roomOf((host.closest('section') ?? host.ownerDocument.documentElement).getBoundingClientRect());

/** The panels in another room. What was opened stays open, as long as it has a place of the same kind. */
export const rearranged = (before: Panels, room: Room): Panels =>
  before.narrow === room.narrow
    ? { ...before, ...room }
    : { ...(room.narrow ? NARROW_PANELS : PANELS), ...room };

const RIGHT = { format: false, comments: false, inspect: false, text: false };
/** With the panel that compares, or without it. */
export const withInspect = (before: Panels, inspect: boolean): Panels =>
  before.inspect === inspect ? before : toggled(before, 'inspect');
/** Two on the same side, or any two where there is no room, take the place of each other. */
export const toggled = (before: Panels, which: Exclude<keyof Panels, keyof Room>): Panels => ({
  ...before,
  ...(before.narrow ? { shapes: false } : {}),
  ...(before.narrow || which !== 'shapes' ? RIGHT : {}),
  [which]: !before[which],
});

/** Whether the pages are in the panel on the left. Else they are below the drawing. */
export function listsPages({ narrow, shapes }: Panels, stage: Stage | undefined): boolean {
  return shapes && !narrow && stage?.commands.hasSlides() !== true;
}

/** The tools that lie over the drawing, where there is room. Else the bar has them. */
export const toolsOver = (
  { workflow, readOnly = false }: { workflow?: unknown; readOnly?: boolean },
  { narrow }: Panels,
): 'all' | 'steps' | undefined => {
  if (narrow || readOnly) return undefined;
  return workflow === undefined ? 'all' : 'steps';
};
