import type { Stage } from '@meguri-dev/core';

import { useLayoutEffect, useRef } from '#jsx';

import type { Panels } from './panels';

/**
 * Where a panel goes below the drawing and takes half of its height, the drawing keeps its middle, and what is chosen
 * stays in sight.
 */
export function useSheet(stage: Stage | undefined, panels: Panels): void {
  const { narrow, short, format, comments, inspect, text } = panels;
  const isOpen = narrow && !short && (format || comments || inspect || text);
  const wasRef = useRef(false);
  useLayoutEffect(() => {
    if (stage === undefined || wasRef.current === isOpen) return;
    wasRef.current = isOpen;
    stage.commands.keepMiddle(isOpen ? 2 : 1 / 2);
    if (isOpen && stage.editor.selection().length > 0) stage.commands.show();
  }, [stage, isOpen]);
}
