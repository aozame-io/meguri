/** The motions of the shapes while a drawing is edited: the time that is shown, and the keys at it. */
import { ticking } from '../canvas/ticks';
import type { Page } from '../model';
import {
  clockOf,
  isOver,
  LONGEST_MOTION,
  MOTION_TIME,
  MOTION_WAYS,
  motionLike,
  roundOf,
  soundMotion,
  valueAt,
  withKey,
  type Motion,
  type MotionKey,
  type MotionKeys,
  type MotionKind,
  type MotionWay,
} from '../motion';
import { movingOn, type Mover } from '../shapes/motions';
import type { Editor } from './editor';
import { patched } from './edits';

const motionsOn = (page: Page): Motion[] => movingOn(page).flatMap(({ motion }) => motion ?? []);
/** What a shape that does not move yet begins with: as long as the others on the page take. */
const beginning = (page: Page): Motion => {
  const lengths = motionsOn(page).map(({ length }) => length);
  return { length: lengths.length === 0 ? MOTION_TIME : Math.max(...lengths), keys: {} };
};
type Change = (motion: Motion) => Motion | undefined;

export function motionCommands(editor: Editor) {
  let stop: (() => void) | undefined;
  const time = (): number => editor.state().time ?? 0;
  const change = (ids: readonly string[], to: Change, group?: string): void => {
    editor.edit(
      (page) =>
        patched(page, ids, (thing) => {
          if (thing.kind === 'layer') return thing;
          const next = to(thing.motion ?? beginning(page));
          return { ...thing, motion: next && soundMotion(next) };
        }),
      group === undefined ? {} : { group },
    );
  };
  const pause = (): void => {
    stop?.();
    if (editor.state().runs) editor.set({ runs: false });
  };
  /** How long there is something new to see on the page. */
  const length = (): number => {
    const all = motionsOn(editor.drawn());
    return all.length === 0 ? MOTION_TIME : Math.max(...all.map((one) => one.length));
  };
  return {
    /** The shapes of the page that move, from the back to the front. */
    moving: (): readonly Mover[] => movingOn(editor.drawn()),
    /** How long the longest motion of the page takes. */
    motionLength: length,
    /** Shows the page at a time after its motions began, or as it is drawn. */
    showTime(at: number | undefined): void {
      pause();
      editor.set({
        time: at === undefined ? undefined : Math.min(LONGEST_MOTION, Math.max(0, Math.round(at))),
        records: at !== undefined && editor.state().records,
      });
    },
    /** Lets the motions go on from the time that is shown, or begin again where all of them are over. */
    playMotions(): void {
      const motions = motionsOn(editor.drawn());
      pause();
      if (motions.length === 0 || typeof requestAnimationFrame === 'undefined') return;
      const from = isOver(motions, time()) ? 0 : time();
      editor.set({ time: from, runs: true });
      stop = ticking(globalThis.window, (gone) => {
        // The keys can be changed while it goes on
        const all = motionsOn(editor.drawn());
        const end = isOver(all, from + gone);
        editor.set({ time: end ? roundOf(all) : from + gone, runs: !end });
        return !end;
      });
    },
    pauseMotions: pause,
    /** Whether a shape that is moved, turned or made fainter by hand is so at that time only. */
    recordMotions(on: boolean): void {
      editor.set({ records: on, time: time() });
    },
    /** What a shape has at the time that is shown. */
    motionValue({ motion }: Mover, way: MotionWay): number {
      return valueAt(way, motion?.keys[way], motion === undefined ? 0 : clockOf(motion, time()));
    },
    /** Sets what the chosen shapes have at the time that is shown. */
    setMotion(way: MotionWay, to: number): void {
      change(
        editor.selection(),
        (motion) => withKey(motion, way, { at: clockOf(motion, time()), to }),
        `motion ${way}`,
      );
    },
    /** Another time, value or ease for a key. A key that is already there gives way. */
    changeKey(id: string, way: MotionWay, at: number, to: Partial<MotionKey>): void {
      change(
        [id],
        (motion) => {
          const keys = motion.keys[way] ?? [];
          const key = keys.find((one) => one.at === at);
          if (key === undefined) return motion;
          const others = keys.filter((one) => one !== key);
          return { ...motion, keys: { ...motion.keys, [way]: [...others, { ...key, ...to }] } };
        },
        `key ${id} ${way}`,
      );
    },
    removeKey(id: string, way: MotionWay, at: number): void {
      change([id], (motion) => ({
        ...motion,
        keys: { ...motion.keys, [way]: (motion.keys[way] ?? []).filter((one) => one.at !== at) },
      }));
    },
    /** Gives the chosen shapes one of the motions that are often wanted, or none. */
    moveLike(kind: MotionKind | undefined): void {
      change(editor.selection(), ({ length: lasts }) =>
        kind === undefined ? undefined : motionLike(kind, lasts),
      );
    },
    /** How long the motion takes, and whether it begins again. Keys after the end go with it. */
    lengthenMotion(lasts: number): void {
      change(
        editor.selection(),
        (motion) => {
          const by = lasts / motion.length;
          const later = (key: MotionKey): MotionKey => ({ ...key, at: key.at * by });
          const keys: MotionKeys = Object.fromEntries(
            MOTION_WAYS.flatMap((way) => {
              const own = motion.keys[way];
              return own === undefined ? [] : [[way, own.map(later)] as const];
            }),
          );
          return { ...motion, length: lasts, keys };
        },
        'motion length',
      );
    },
    repeatMotion(again: Motion['again']): void {
      change(editor.selection(), (motion) => ({ ...motion, again }));
    },
  };
}
