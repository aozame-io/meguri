import { useCallback } from '#jsx';

import type { ClickEvent, OnAdded } from './events';
import type { Panels } from './panels';

/** Where the list lies over the drawing, it makes way for what was just put there. */
export const useMakeWay = (
  hostRef: { readonly current: HTMLElement | null },
  narrow: boolean,
  setPanels: (change: (before: Panels) => Panels) => void,
): OnAdded =>
  useCallback(
    (by?: ClickEvent) => {
      // After a press the next key is for the new shape. Who uses the keyboard stays in the list
      if (by?.detail !== 0) hostRef.current?.focus({ preventScroll: true });
      if (narrow) setPanels((before) => ({ ...before, shapes: false }));
    },
    [hostRef, narrow, setPanels],
  );
