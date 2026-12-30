import type { Stage } from '@meguri-dev/core';

import { useEffect, useRef } from '#jsx';

import { rearranged, roomOf, type Panels } from './panels';
import { useSheet } from './useSheet';

import s from './diagram.module.css';

/** How the stylesheet knows the room, and that a text is written. */
export const roomClasses = ({ narrow, short }: Panels, isWriting: boolean) => [
  narrow && s['is-narrow'],
  short && s['is-short'],
  isWriting && s['is-writing'],
];

/**
 * Puts the panels where they fit when a phone or a tablet is turned, or the window gets another width. The height alone
 * says nothing: the keyboard on the glass takes from it. What was in the middle of the drawing stays there.
 */
export function useRoom(
  stage: Stage | undefined,
  hostRef: { current: HTMLElement | null },
  panels: Panels,
  setPanels: (change: (before: Panels) => Panels) => void,
): void {
  useSheet(stage, panels);
  const appearedRef = useRef<Stage | undefined>(undefined);
  useEffect(() => {
    // The panels have just taken their room, or made some: before that, the drawing would jump under the mouse
    if (stage === undefined || appearedRef.current === stage) return;
    appearedRef.current = stage;
    stage.commands.fit();
    stage.appear();
  }, [stage, panels.narrow]);
  useEffect(() => {
    const whole = hostRef.current?.closest('section');
    if (stage === undefined || whole === null || whole === undefined) return undefined;
    const sizeNow = () => whole.getBoundingClientRect();
    let last = sizeNow();
    const observer = new ResizeObserver(() => {
      const now = sizeNow();
      const before = last;
      last = now;
      if (now.width === before.width || now.width === 0 || before.width === 0) return;
      const [was, is] = [roomOf(before), roomOf(now)];
      if (was.narrow === is.narrow && was.short === is.short) {
        // Only the bar changes, and the drawing keeps its place
        if (was.tight !== is.tight) setPanels((shown) => rearranged(shown, is));
        return;
      }
      const { view } = stage.editor.state();
      stage.editor.set({
        view: {
          ...view,
          x: view.x + (before.width - now.width) / 2 / view.scale,
          y: view.y + (before.height - now.height) / 2 / view.scale,
        },
      });
      setPanels((shown) => rearranged(shown, is));
    });
    observer.observe(whole);
    return () => observer.disconnect();
  }, [stage, hostRef, setPanels]);
}
