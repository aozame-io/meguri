import type { Stage } from '@meguri-dev/core';

import { useEffect, useLayoutEffect, useRef } from '#jsx';

import { keptNudges } from './keptNudges';
import { keptSketching } from './keptSketching';
import { useWebFonts } from './useWebFonts';

import s from './diagram.module.css';

type HostRef = { current: HTMLElement | null };
/** Whether only the drawing is on the screen. What the reader set for the keys comes back with the stage. */
export function useBare(stage: Stage | undefined, hostRef: HostRef): string | undefined {
  const bare = stage?.editor.state().bare === true;
  useEffect(() => {
    const nudges = keptNudges();
    // Mostly there are none, and another empty one would draw all panels once more
    const own = Object.keys(nudges).length > 0 && { nudges };
    stage?.editor.set({ ...own, sketching: keptSketching() });
  }, [stage]);
  useWebFonts(stage);
  const lastRef = useRef({ bare, left: 0, top: 0 });
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (host === null || stage === undefined) return;
    const { left, top } = host.getBoundingClientRect();
    const last = lastRef.current;
    lastRef.current = { bare, left, top };
    if (last.bare === bare) return;
    // The drawing stays where it was on the screen, though its corner is elsewhere now
    const { view } = stage.editor.state();
    const [x, y] = [(left - last.left) / view.scale, (top - last.top) / view.scale];
    stage.editor.set({ view: { ...view, x: view.x + x, y: view.y + y } });
  });
  useEffect(() => {
    // What had the focus may be gone from sight, and the keys with it
    if (bare) hostRef.current?.focus({ preventScroll: true });
  }, [bare, hostRef]);
  return bare ? s['is-bare'] : undefined;
}
