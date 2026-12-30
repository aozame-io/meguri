/** How far one press of an arrow key moves something. */
import { type InferOutput, minValue, object, optional, pipe, safeParse } from 'valibot';

import { numberUpTo } from '../outside';
import type { Editor } from './editor';

export const MOST_NUDGE = 1000;
const step = optional(pipe(numberUpTo(MOST_NUDGE), minValue(0)));
const NudgesKept = object({ usual: step, shifted: step });
/** What the reader has said. Left out, it is a step of the grid, and with Shift 1. */
export type Nudges = Readonly<InferOutput<typeof NudgesKept>>;

/** What the browser has kept of it; nothing of what cannot be read. */
export function nudgesFrom(text: string | null): Nudges {
  try {
    const read = safeParse(NudgesKept, JSON.parse(text ?? '{}'));
    return read.success ? read.output : {};
  } catch {
    return {};
  }
}

export function nudgeOf(editor: Editor, shifted: boolean): number {
  const { grid, gridSize } = editor.page();
  const { nudges } = editor.state();
  return shifted ? (nudges.shifted ?? 1) : (nudges.usual ?? (grid ? gridSize : 1));
}
