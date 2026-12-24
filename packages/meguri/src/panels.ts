/** Which panels are open beside the drawing. */
export type Panels = { shapes: boolean; format: boolean; comments: boolean; narrow: boolean };
export const PANELS: Panels = { shapes: true, format: true, comments: false, narrow: false };
/** Without room for them, they lie over the drawing and are closed at first. */
export const NARROW_PANELS: Panels = {
  shapes: false,
  format: false,
  comments: false,
  narrow: true,
};
/** Below this width there is no room. */
export const NARROW = 720;

/** Two on the same side, or any two where there is no room, take the place of each other. */
export const toggled = (before: Panels, which: 'shapes' | 'format' | 'comments'): Panels => ({
  ...before,
  ...(before.narrow ? { shapes: false } : {}),
  ...(before.narrow || which !== 'shapes' ? { format: false, comments: false } : {}),
  [which]: !before[which],
});
