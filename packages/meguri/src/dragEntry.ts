/** Dragging a line of the list of contents to another place in it. */
import type { Commands } from '@meguri-dev/core';
import type { Spot } from '@meguri-dev/core/internal';

import type { PressEvent } from './events';

/** The line at a place of the window, and whether that is its upper part, its lower part or its middle. */
function spotAt(
  at: PointerEvent,
  canHold: (id: string) => boolean,
): [Spot, HTMLElement] | undefined {
  const line = document.elementFromPoint(at.clientX, at.clientY)?.closest('[data-entry]');
  if (!(line instanceof HTMLElement)) return undefined;
  const id = line.dataset['entry'] ?? '';
  const { top, height } = line.getBoundingClientRect();
  const part = (at.clientY - top) / height;
  const edge = canHold(id) ? 0.3 : 0.5;
  const where = part < edge ? 'before' : part >= 1 - edge ? 'after' : 'inside';
  return [{ id, where }, line];
}

/** Follows the pointer from a press on a line. A line across the list shows where it would go. */
export function dragEntry(
  { button, pointerType, clientX, clientY }: PressEvent,
  id: string,
  commands: Commands,
  canHold: (id: string) => boolean,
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
    if (drops && to !== undefined) commands.moveEntry(id, to);
  };
  document.addEventListener(
    'pointermove',
    (at) => {
      isDragging ||= Math.hypot(at.clientX - clientX, at.clientY - clientY) > 4;
      if (!isDragging) return;
      const [spot, line] = spotAt(at, canHold) ?? [];
      const isPlace = spot !== undefined && line !== undefined && commands.canMoveEntry(id, spot);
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
