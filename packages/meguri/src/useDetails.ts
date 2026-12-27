import { useEffect, useState } from '#jsx';

import type { Panels } from './panels';

/**
 * Opens the panel at the first field of what is chosen, each time that the number it returns the setter of goes up: where the
 * texts are not typed in the drawing, that is what a double click or Enter leads to.
 */
export function useDetails(
  hostRef: { current: HTMLElement | null },
  setPanels: (change: (before: Panels) => Panels) => void,
): (change: (times: number) => number) => void {
  const [times, setTimes] = useState(0);
  useEffect(() => {
    if (times === 0) return undefined;
    setPanels((before) => (before.format ? before : { ...before, format: true }));
    const view = hostRef.current?.ownerDocument.defaultView;
    // The panel is drawn with what was chosen by then. Of a column its own part comes after that of the table
    const frame = view?.requestAnimationFrame(() => {
      const parts = hostRef.current
        ?.closest('section')
        ?.querySelectorAll('aside > section:has(input, select)');
      const last = parts?.item(parts.length - 1);
      last?.querySelector<HTMLElement>('input, select')?.focus();
    });
    return () => {
      if (frame !== undefined) view?.cancelAnimationFrame(frame);
    };
  }, [times, hostRef, setPanels]);
  return setTimes;
}
