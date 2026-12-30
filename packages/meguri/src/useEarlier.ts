import type { Diagram, Stage } from '@meguri-dev/core';

import { useEffect, useRef } from '#jsx';

import { withInspect, type Panels } from './panels';

/** Compares the drawing with the one that the app gives, and shows what is not the same as long as there is one. */
export function useEarlier(
  stage: Stage | undefined,
  earlier: Diagram | undefined,
  setPanels: (change: (before: Panels) => Panels) => void,
): void {
  const beforeRef = useRef<Diagram | undefined>(undefined);
  useEffect(() => {
    if (stage === undefined || beforeRef.current === earlier) return;
    const isShown = beforeRef.current !== undefined;
    beforeRef.current = earlier;
    stage.commands.compareWith(earlier);
    // What the reader closed stays closed while one follows the other
    if (isShown !== (earlier !== undefined))
      setPanels((before) => withInspect(before, earlier !== undefined));
  }, [stage, earlier, setPanels]);
}
