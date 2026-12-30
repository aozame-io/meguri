/** When the panels are drawn again: after the drawing, and only the parts for which something has changed. */
import type { Stage } from '@meguri-dev/core';

import { useEffect, useState } from '#jsx';

import { shownOf } from './panels';

const followers = new WeakMap<Stage, Set<() => void>>();

/** What `read` gives, also between two turns of the panels. For what changes with each step of the wheel. */
export function useFollowed<T>(stage: Stage | undefined, read: (stage: Stage) => T): T | undefined {
  const [, setSeen] = useState(stage && read(stage));
  useEffect(() => {
    if (stage === undefined) return undefined;
    const all = followers.get(stage) ?? new Set();
    followers.set(stage, all);
    // The same as before draws nothing
    const look = (): void => setSeen(() => read(stage));
    all.add(look);
    look();
    return () => {
      all.delete(look);
    };
  }, [stage, read]);
  return stage && read(stage);
}

/** The panels wait no longer than this, in milliseconds, also where one frame follows the other without a pause. */
const MOST = 100;

const seenOf = ({ editor, commands }: Stage): readonly unknown[] => [
  ...shownOf(editor.state()),
  commands.isLost(),
];

type PanelTurns = {
  /** The panels are drawn for this stage now, whatever has changed. */
  begin: (stage: Stage) => void;
  told: (stage: Stage) => void;
  stop: () => void;
};
/**
 * For `onState` of a stage. `turn` draws the panels when they show something else by now. That waits until the drawing is on
 * the screen: the panels take longer than the drawing, which would come later by that. Keys that are held down can bring
 * more than one step in that time, and get one turn.
 */
export function panelTurns(turn: () => void): PanelTurns {
  let before: readonly unknown[] = [];
  let waiting:
    | { readonly timer: ReturnType<typeof setTimeout>; readonly since: number }
    | undefined;
  const stop = (): void => {
    clearTimeout(waiting?.timer);
    waiting = undefined;
  };
  const now = (): void => {
    stop();
    turn();
  };
  return {
    begin(stage) {
      before = seenOf(stage);
    },
    told(stage) {
      followers.get(stage)?.forEach((look) => look());
      const next = seenOf(stage);
      if (next.every((value, i) => value === before[i])) return;
      before = next;
      waiting ??= { timer: setTimeout(now), since: performance.now() };
      if (performance.now() - waiting.since > MOST) now();
    },
    stop,
  };
}
