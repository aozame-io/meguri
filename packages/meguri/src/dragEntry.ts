/** Dragging a line of a list to another place in it. */
import { type Commands, ThingId, sure } from '@meguri-dev/core';
import type { Spot as EntrySpot } from '@meguri-dev/core/internal';

import type { PressEvent } from './events';

/** The line is one of a thing, or of a page. */
type Spot = Omit<EntrySpot, 'id'> & { readonly id: string };
const entrySpot = (spot: Spot): EntrySpot => ({ ...spot, id: sure(ThingId, spot.id) });

/** The line at a place of the window, and whether that is its upper part, its lower part or its middle. */
function spotAt(
  at: PointerEvent,
  canHold: (id: string) => boolean,
  isAcross: boolean,
): [Spot, HTMLElement] | undefined {
  const line = document.elementFromPoint(at.clientX, at.clientY)?.closest('[data-entry]');
  if (!(line instanceof HTMLElement)) return undefined;
  const id = line.dataset['entry'] ?? '';
  const { left, top, width, height } = line.getBoundingClientRect();
  const part = isAcross ? (at.clientX - left) / width : (at.clientY - top) / height;
  const edge = canHold(id) ? 0.3 : 0.5;
  const where = part < edge ? 'before' : part >= 1 - edge ? 'after' : 'inside';
  return [{ id, where }, line];
}

type Dropping = {
  /** Whether something can be put into that line, and not only before or after it. */
  readonly canHold: (id: string) => boolean;
  readonly canDrop: (spot: Spot) => boolean;
  readonly drop: (spot: Spot) => void;
  /** Its lines stand beside each other. */
  readonly isAcross?: boolean;
};
/** Follows the pointer from a press on a line. A line across the list shows where it would go. */
export function dragLine(
  { button, pointerType, clientX, clientY }: PressEvent,
  { canHold, canDrop, drop, isAcross = false }: Dropping,
): void {
  // A finger scrolls the list
  if (button !== 0 || pointerType === 'touch') return;
  const stop = new AbortController();
  const { signal } = stop;
  let isDragging = false;
  let found: { spot: Spot; line: HTMLElement } | undefined;
  const mark = (next: typeof found): void => {
    if (found !== undefined) delete found.line.dataset['drop'];
    found = next;
    if (found !== undefined) found.line.dataset['drop'] = found.spot.where;
  };
  const end = (drops: boolean): void => {
    stop.abort();
    const to = found?.spot;
    mark(undefined);
    if (drops && to !== undefined) drop(to);
  };
  document.addEventListener(
    'pointermove',
    (at) => {
      isDragging ||= Math.hypot(at.clientX - clientX, at.clientY - clientY) > 4;
      if (!isDragging) return;
      const [spot, line] = spotAt(at, canHold, isAcross) ?? [];
      const isPlace = spot !== undefined && line !== undefined && canDrop(spot);
      mark(isPlace ? { spot, line } : undefined);
    },
    { signal },
  );
  document.addEventListener('pointerup', () => end(true), { signal });
  document.addEventListener('pointercancel', () => end(false), { signal });
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') end(false);
    },
    { signal },
  );
}

/** The same for the contents of a page. */
export const dragEntry = (
  event: PressEvent,
  id: ThingId,
  commands: Commands,
  canHold: (id: string) => boolean,
): void =>
  dragLine(event, {
    canHold,
    canDrop: (spot) => commands.canMoveEntry(id, entrySpot(spot)),
    drop: (spot) => {
      commands.moveEntry(id, entrySpot(spot));
    },
  });
