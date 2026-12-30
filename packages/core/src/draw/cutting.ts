/** Frames that cut off what reaches beyond them, as a screen does with a picture that is larger than itself. */
import { NO_THING, type ThingId } from '../brands';
import { add, boxAround, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { nameFor } from '../id';
import type { Shape } from '../model';
import { pathText } from '../shapes/path';
import { around, asRuled, cornersOn, type Placed } from '../shapes/place';
import { after, lensOf, shiftedBy, tiltedBox, type Lens } from './lens';
import { doesMask, isMask, maskOf } from './masks';
import { repeated, repeatedBox } from './repeating';
import type { Scene } from './scene';
import { shapePath, transformOf } from './thingMarks';
import { tilted, tiltedEdge } from './tilting';

type Standing = Pick<Scene, 'family' | 'placed'>;

const ZERO: Point = { x: 0, y: 0 };

/** Left out, all of the frames count, and what lies in them stands where it is drawn. */
export type Cutting = {
  /** Whether that frame counts. */
  readonly counts?: (id: ThingId) => boolean;
  /** How far a thing that lies in that frame is moved. */
  readonly shiftOf?: (frame: ThingId, id: ThingId) => Point;
};
const clipsIn = ({ clips, collapsed }: Shape): boolean => clips === true && !collapsed;
/** Whether something else is seen only in part because of it, or more than once. */
export const cuts = (shape: Shape): boolean =>
  shape.repeats !== undefined || shape.tilt !== undefined || clipsIn(shape) || isMask(shape);

/** What cuts a thing, or draws it again and again, from the nearest outwards. */
type Around = { readonly placed: Placed; readonly does: 'cut' | 'repeat' | 'tilt' };
function aroundOf({ family, placed }: Standing, id: string, { counts }: Cutting = {}): Around[] {
  const thing = family.byId.get(id);
  if (thing === undefined) return [];
  const does = (as: Around['does'], by: Placed | undefined): Around | undefined =>
    by !== undefined && counts?.(by.shape.id) !== false ? { placed: by, does: as } : undefined;
  return [thing, ...around(family, thing)].flatMap((one) => {
    const [frame, mask] = [placed.get(one.id), placed.get(maskOf(family, one) ?? NO_THING)];
    const isFrame = one !== thing && frame !== undefined && clipsIn(frame.shape);
    return [
      does('cut', isFrame ? frame : undefined),
      does('repeat', frame?.shape.repeats === undefined ? undefined : frame),
      does('cut', mask),
      does('tilt', frame?.shape.tilt === undefined ? undefined : frame),
    ].filter((found) => found !== undefined);
  });
}
/** The frames and masks that cut a thing, from the nearest outwards. */
export const framesOf = (scene: Standing, id: string, how: Cutting = {}): Placed[] =>
  aroundOf(scene, id, how).flatMap(({ placed, does }) => (does === 'cut' ? [placed] : []));

/** How a thing is seen that is turned in space, by itself or with what it lies in. Nothing where it lies flat. */
export const lensFor = (scene: Standing, id: string): Lens | undefined =>
  aroundOf(scene, id).reduce<Lens | undefined>((sum, { placed, does }) => {
    const { tilt } = placed.shape;
    if (does !== 'tilt' || tilt === undefined) return sum;
    const lens = lensOf(placed, tilt);
    return sum === undefined ? lens : after(sum, lens);
  }, undefined);

/** A box with all places where it is drawn again, whether it is cut there or not. */
export const boxWithRepeats = (scene: Standing, id: ThingId, box: Box): Box =>
  aroundOf(scene, id).reduce((sum, { placed, does }) => {
    const { tilt } = placed.shape;
    if (does === 'tilt') return tilt === undefined ? sum : tiltedBox(sum, placed, tilt);
    return does === 'repeat' ? repeatedBox(sum, placed) : sum;
  }, box);

/** What is left of a box on the sheet; nothing when all of it is cut off. With all places where it is drawn again. */
export function cutBox(
  scene: Standing,
  id: ThingId,
  box: Box | undefined,
  how: Cutting = {},
): Box | undefined {
  let left = box;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first frame that leaves nothing
  for (const { placed: frame, does } of aroundOf(scene, id, how)) {
    if (does === 'repeat') {
      left &&= repeatedBox(left, frame);
      continue;
    }
    if (does === 'tilt') {
      const { tilt } = frame.shape;
      left &&= tilt === undefined ? left : tiltedBox(left, frame, tilt);
      continue;
    }
    const edge = boxAround(cornersOn(frame));
    if (left === undefined || edge === undefined) return undefined;
    const { width: wide, height: high } = left;
    const at = add(left, how.shiftOf?.(frame.shape.id, id) ?? ZERO);
    const [x, y] = [Math.max(at.x, edge.x), Math.max(at.y, edge.y)];
    const width = Math.min(at.x + wide, edge.x + edge.width) - x;
    const height = Math.min(at.y + high, edge.y + edge.height) - y;
    // A line that lies level has no height, and is seen all the same
    left = width < 0 || height < 0 ? undefined : { x, y, width, height };
  }
  return left;
}

const windows = new WeakMap<Placed, { readonly id: string; readonly made: Mark }>();
/** The form of the frame, by a name that goes by it: the same in every drawing with such a frame there. */
function windowOf(frame: Placed): { readonly id: string; readonly made: Mark } {
  const known = windows.get(frame);
  if (known !== undefined) return known;
  const [d, transform] = [pathText(shapePath(asRuled(frame))), transformOf(frame)];
  const id = `meguri-cut-${nameFor(`${transform} ${d}`)}`;
  const now = { id, made: mark('clipPath', { id }, [mark('path', { d, transform })]) };
  windows.set(frame, now);
  return now;
}

/** All that is done to a thing, from the nearest frame outwards. */
function framed(
  whole: Mark,
  frames: readonly Around[],
  id: ThingId,
  shiftIn: (frame: Placed) => Point,
): Mark {
  const isTilted = frames.some(({ does }) => does === 'tilt');
  /** How it is seen from this one on, up to where it is drawn again: once for all, as each time makes more pieces. */
  const seenFrom = (first: number): Lens | undefined => {
    if (!isTilted) return undefined;
    const rest = frames.slice(first);
    const end = rest.findIndex(({ does }) => does === 'repeat');
    return rest
      .slice(0, end === -1 ? undefined : end)
      .map(({ placed, does }) => {
        const { tilt } = placed.shape;
        return does === 'tilt' && tilt !== undefined
          ? lensOf(placed, tilt)
          : shiftedBy(shiftIn(placed));
      })
      .reduce<Lens | undefined>(
        (one, next) => (one === undefined ? next : after(one, next)),
        undefined,
      );
  };
  const seen = (one: Mark, first: number): Mark => {
    const lens = seenFrom(first);
    return lens === undefined ? one : tilted(one, lens, `${id}-${String(first)}`);
  };
  return frames.reduce(
    (made, { placed: frame, does }, i) => {
      if (does === 'tilt') return made;
      if (does === 'repeat') return seen(repeated(made, frame, id), i + 1);
      const { id: name, made: edge } = windowOf(frame);
      const lens = seenFrom(i + 1);
      if (isTilted) {
        const key = `${id}-${String(i)}`;
        const at = lens === undefined ? edge : tiltedEdge(edge, lens, key);
        return mark('g', { 'clip-path': `url(#${String(at.attrs['id'])})` }, [at, made], id);
      }
      const { x, y } = shiftIn(frame);
      const transform = `translate(${String(tidy(x))} ${String(tidy(y))})`;
      const shifted = x === 0 && y === 0 ? made : mark('g', { transform }, [made], id);
      return mark('g', { 'clip-path': `url(#${name})` }, [edge, shifted], id);
    },
    seen(whole, 0),
  );
}

/** The last one of each: a mark that is the same as before is not looked into again. */
const cutBefore = new WeakMap<Mark, { readonly frames: readonly Around[]; readonly made: Mark }>();

/** The marks of a scene without what the frames cut off. */
export function cutting(
  scene: Standing,
  wholeOf: (id: ThingId) => Mark | undefined,
  how: Cutting = {},
): (id: ThingId) => Mark | undefined {
  return (id) => {
    const thing = scene.family.byId.get(id);
    if (thing !== undefined && doesMask(scene.family, thing)) return undefined;
    const whole = wholeOf(id);
    const frames = aroundOf(scene, id, how);
    if (whole === undefined || frames.length === 0) return whole;
    const { shiftOf } = how;
    const before = shiftOf === undefined ? cutBefore.get(whole) : undefined;
    if (
      before?.frames.length === frames.length &&
      before.frames.every(
        ({ placed, does }, i) => placed === frames[i]?.placed && does === frames[i].does,
      )
    )
      return before.made;
    const seen = framed(whole, frames, id, (frame) => shiftOf?.(frame.shape.id, id) ?? ZERO);
    // What it mixes with is outside of the frames
    const { style } = whole.attrs;
    const made = style === undefined ? seen : mark('g', { style }, [seen], id);
    if (shiftOf === undefined) cutBefore.set(whole, { frames, made });
    return made;
  };
}
