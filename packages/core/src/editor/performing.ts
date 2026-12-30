/** Goes through the actions of a link: one after the other, some of them slowly, some together. */
import type { ThingId } from '../brands';
import { middle } from '../canvas/geometry';
import { fitted, type Size, type View } from '../canvas/view';
import type { Action } from '../file/actions';
import { meant, NO_VEILS, veil, veilsOf, type Veil } from './acting';
import type { Editor } from './editor';
import { openOf } from './tags';

type Performing = {
  screen: () => Size;
  open: (link: string) => void;
  /** Shows the page so many further on. */
  turn: (by: 1 | -1) => void;
  /** What has come up is to be seen. */
  bring: (ids: readonly ThingId[]) => void;
  /** Whether nothing is to move, because the one who looks wants it so. */
  isCalm: () => boolean;
};
const TICK = 16;
/** So long all stands still before it begins again. */
const PAUSE = 1000;

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

export function createPerforming(
  editor: Editor,
  { screen, open, turn, bring, isCalm }: Performing,
) {
  /** What has begun and is not over, and how it ends at once. */
  const running = new Map<object, { timer: ReturnType<typeof setTimeout>; end: () => void }>();
  let count = 0;

  const later = (time: number, then: () => void, end: () => void = then): void => {
    const own = {};
    const timer = setTimeout(() => {
      running.delete(own);
      then();
    }, time);
    running.set(own, { timer, end });
  };
  /** Draws it bit by bit, from 0 to 1. */
  const during = (time: number, draw: (share: number) => void): void => {
    const start = performance.now();
    const page = editor.page().id;
    // Another page has come: there is nothing left to end
    const drawHere = (share: number): void => {
      if (editor.page().id === page) draw(share);
    };
    const next = (): void => {
      if (editor.page().id !== page) return;
      const share = Math.min(1, (performance.now() - start) / time);
      draw(share);
      if (share < 1) later(TICK, next, () => drawHere(1));
    };
    if (time === 0) draw(1);
    else next();
  };
  const stop = (): void => {
    const ends = [...running.values()];
    running.clear();
    ends.forEach(({ timer, end }) => {
      clearTimeout(timer);
      end();
    });
  };

  const moveTo = (to: View, time: number): void => {
    const from = editor.state().view;
    during(time, (share) => {
      editor.set({
        view: {
          x: between(from.x, to.x, share),
          y: between(from.y, to.y, share),
          scale: between(from.scale, to.scale, share),
        },
      });
    });
  };
  /** Brings the things slowly to an opacity, from the one that they have. */
  const fade = (action: Action & { time: number }, time: number, group: string): void => {
    const drawn = new Map(editor.page().things.map((thing) => [thing.id, thing]));
    const opacityOf = (id: ThingId): number => {
      const thing = drawn.get(id);
      return thing === undefined || thing.kind === 'layer' ? 1 : thing.look.opacity;
    };
    const things = meant(editor.seen(), action).map((thing) => {
      const { id, hidden } = thing;
      const now = hidden || thing.kind === 'layer' ? 0 : thing.look.opacity;
      // Also what the drawing has as good as hidden comes up
      const own = opacityOf(id) || 1;
      if (action.does === 'fadeIn') return { id, from: now, to: own, end: { hidden: false } };
      if (action.does === 'fadeOut')
        // It is hidden then, and has its own look when it is shown again
        return { id, from: now, to: 0, end: { hidden: true, opacity: own } };
      return { id, from: now, to: action.does === 'opacity' ? action.opacity : now, end: {} };
    });
    during(time, (share) => {
      const veils = things.map(({ id, from, to, end }): [string, Veil] => [
        id,
        share === 1
          ? { opacity: to, ...end }
          : { opacity: between(from, to, share), ...(action.does === 'fadeIn' ? end : {}) },
      ]);
      veil(editor, new Map(veils), group);
    });
  };
  const glow = (action: Extract<Action, { does: 'highlight' }>): void => {
    const { color, opacity, time } = action;
    const own = { ids: meant(editor.seen(), action).map(({ id }) => id), color, opacity };
    editor.set({ glows: [...editor.state().glows, own] });
    later(time, () => {
      editor.set({ glows: editor.state().glows.filter((one) => one !== own) });
    });
  };

  type Going = Extract<Action, { does: 'scroll' | 'viewbox' }>;
  const go = (action: Going, time: number): void => {
    const size = screen();
    if (size.width === 0) return;
    if (action.does === 'viewbox') {
      moveTo(fitted(action.box, size, 0, 8), time);
      return;
    }
    const [first] = meant(editor.seen(), action);
    const box = first === undefined ? undefined : editor.bounds([first.id]);
    if (box === undefined) return;
    const { scale } = editor.state().view;
    const { x, y } = middle(box);
    moveTo({ scale, x: x - size.width / 2 / scale, y: y - size.height / 2 / scale }, time);
  };
  /** Does one, and says how long it takes. */
  const perform = (action: Action, group: string): number => {
    const page = editor.seen();
    const { does } = action;
    if (does === 'open') open(action.link);
    else if (does === 'page') turn(action.by);
    else if (does === 'highlight') glow(action);
    else if (does === 'wait') return action.time;
    else if (does === 'select') {
      const ids = meant(page, action).map(({ id }) => id);
      editor.select(openOf(page, ids));
    } else if (does === 'scroll' || does === 'viewbox') {
      const time = isCalm() ? 0 : action.time;
      go(action, time);
      return time;
    } else if (does === 'fadeIn' || does === 'fadeOut' || does === 'opacity') {
      // An edit is a step to go back to, and none of its frames is
      const time = isCalm() || !editor.state().fixed ? 0 : action.time;
      fade(action, time, group);
      return time;
    } else veil(editor, veilsOf(page, editor.page(), action), group);
    return 0;
  };

  return {
    /** Ends what still goes on, as it would have ended. What was still to come does not come. */
    stop,
    /** `again`: from the beginning when it is over, with all as it was. */
    start(actions: readonly Action[], again = false): void {
      stop();
      count += 1;
      const group = `actions ${String(count)}`;
      const hidden = new Set(editor.seen().things.flatMap((one) => (one.hidden ? [one.id] : [])));
      // Who says what is to be seen gets that
      const isPlaced = actions.some(({ does }) => does === 'scroll' || does === 'viewbox');
      const rest = (): void => {
        const shown = editor.seen().things.filter((one) => !one.hidden && hidden.has(one.id));
        if (!isPlaced && shown.length > 0) bring(shown.map(({ id }) => id));
      };
      let ready = 0;
      const from = (first: number): void => {
        const now = performance.now();
        const wait = actions.findIndex((action, i) => {
          if (i < first) return false;
          if (i > first && action.isAtOnce !== true && ready > now) return true;
          ready = Math.max(ready, now + perform(action, group));
          return false;
        });
        rest();
        const { id } = editor.page();
        if (wait === -1 && !again) return;
        const goOn = (): void => {
          if (editor.page().id !== id) return;
          if (wait === -1) editor.set({ veils: NO_VEILS, glows: [] });
          from(Math.max(wait, 0));
        };
        later(wait === -1 ? Math.max(ready - now, 0) + PAUSE : ready - now, goOn, () => undefined);
      };
      from(0);
    },
  };
}
