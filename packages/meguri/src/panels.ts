import type { EditorState } from '@meguri-dev/core/internal';

/** What the panels show of the editor. A drag that is going on is not among it, so they are not drawn with it. */
export const shownOf = (state: EditorState): readonly unknown[] => {
  const { history, view, tool, fixed, whitePaper, still, shaping, cropping, typing, letters } =
    state;
  return [history, view.scale, tool, fixed, whitePaper, still, shaping, cropping, typing, letters];
};

/** Which panels stand beside the drawing. */
export type Panels = {
  shapes: boolean;
  format: boolean;
  comments: boolean;
  inspect: boolean;
  narrow: boolean;
};
export const PANELS: Panels = {
  shapes: true,
  format: true,
  comments: false,
  inspect: false,
  narrow: false,
};
/** Where there is no room they lie over the drawing, and are closed at first. */
export const NARROW_PANELS: Panels = { ...PANELS, shapes: false, format: false, narrow: true };
/** Below this width there is no room. */
const NARROW = 720;
export function isNarrow(host: Element): boolean {
  const whole = host.closest('section') ?? host.ownerDocument.documentElement;
  return whole.getBoundingClientRect().width < NARROW;
}

const RIGHT = { format: false, comments: false, inspect: false };
/** Two on the same side, or any two where there is no room, take the place of each other. */
export const toggled = (before: Panels, which: Exclude<keyof Panels, 'narrow'>): Panels => ({
  ...before,
  ...(before.narrow ? { shapes: false } : {}),
  ...(before.narrow || which !== 'shapes' ? RIGHT : {}),
  [which]: !before[which],
});
