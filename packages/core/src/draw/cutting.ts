/** Frames that cut off what reaches beyond them, as a screen does with a picture that is larger than itself. */
import { NO_THING, type ThingId } from '../brands';
import { add, boxAround, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import type { Shape } from '../model';
import { pathText } from '../shapes/path';
import { around, asRuled, cornersOn, type Placed } from '../shapes/place';
import { doesMask, isMask, maskOf } from './masks';
import type { Scene } from './scene';
import { shapePath, transformOf } from './thingMarks';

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
/** Whether something else is seen only in part because of it. */
export const cuts = (shape: Shape): boolean => clipsIn(shape) || isMask(shape);

/** The frames and masks that cut a thing, from the nearest outwards. */
export function framesOf(
  { family, placed }: Standing,
  id: string,
  { counts }: Cutting = {},
): Placed[] {
  const thing = family.byId.get(id);
  if (thing === undefined) return [];
  return [thing, ...around(family, thing)].flatMap((one) => {
    const [frame, mask] = [placed.get(one.id), placed.get(maskOf(family, one) ?? NO_THING)];
    const isFrame = one !== thing && frame !== undefined && clipsIn(frame.shape);
    return [isFrame ? frame : undefined, mask].flatMap((by) =>
      by !== undefined && counts?.(by.shape.id) !== false ? [by] : [],
    );
  });
}

/** What is left of a box on the sheet; nothing when all of it is cut off. */
export function cutBox(
  scene: Standing,
  id: ThingId,
  box: Box | undefined,
  how: Cutting = {},
): Box | undefined {
  let left = box;
  // oxlint-disable-next-line no-restricted-syntax -- stops at the first frame that leaves nothing
  for (const frame of framesOf(scene, id, how)) {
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
  const id = `meguri-cut-${`${transform} ${d}`.replaceAll(/[^\w.-]+/gu, '_')}`;
  const now = { id, made: mark('clipPath', { id }, [mark('path', { d, transform })]) };
  windows.set(frame, now);
  return now;
}

/** The last one of each: a mark that is the same as before is not looked into again. */
const cutBefore = new WeakMap<Mark, { readonly frames: readonly Placed[]; readonly made: Mark }>();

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
    const frames = framesOf(scene, id, how);
    if (whole === undefined || frames.length === 0) return whole;
    const { shiftOf } = how;
    const before = shiftOf === undefined ? cutBefore.get(whole) : undefined;
    if (
      before?.frames.length === frames.length &&
      before.frames.every((one, i) => one === frames[i])
    )
      return before.made;
    let made = whole;
    frames.forEach((frame) => {
      const { id: name, made: edge } = windowOf(frame);
      const { x, y } = shiftOf?.(frame.shape.id, id) ?? ZERO;
      if (x !== 0 || y !== 0) {
        const transform = `translate(${String(tidy(x))} ${String(tidy(y))})`;
        made = mark('g', { transform }, [made], id);
      }
      made = mark('g', { 'clip-path': `url(#${name})` }, [edge, made], id);
    });
    // What it mixes with is outside of the frames
    const { style } = whole.attrs;
    if (style !== undefined) made = mark('g', { style }, [made], id);
    if (shiftOf === undefined) cutBefore.set(whole, { frames, made });
    return made;
  };
}
