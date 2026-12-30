/** Where the screens stand while a drawing is tried, and how large they are seen. */
import type { ThingId } from '../brands';
import { minus, type Box } from '../canvas/geometry';
import { boundsOf, type Scene } from '../draw/scene';
import type { Passage } from '../passage';
import { radiusRule } from '../shapes/corners';
import { canRound } from '../shapes/forms';
import type { Layer } from './layer';
import { px } from './sizes';

/** A screen on the way, and how it came. */
export type Step = {
  readonly id: ThingId;
  readonly by: Passage | undefined;
  /** The id of the shape on the last screen that it began at. */
  readonly at: ThingId | undefined;
};
/** A screen that is seen, with what darkens the one behind it when it is laid over that. */
export type Shown = Layer & { readonly step: Step; readonly shade?: HTMLElement };
/** What is seen of the way: the last screen, and those that it and others are laid over. */
export const seenOf = (way: readonly Step[]): readonly Step[] =>
  way.slice(
    Math.max(
      0,
      way.findLastIndex(({ by }) => by?.as !== 'over'),
    ),
  );

export const partsOf = (some: readonly Shown[]): HTMLElement[] =>
  some.flatMap(({ frame, shade }) => (shade === undefined ? [frame] : [shade, frame]));

type Placed = Box & { readonly scale: number };
/** A drawn screen that is less high than this is seen larger, up to so much. */
const [SMALL, LARGER] = [560, 3];

/** `end` is 0 at the start of the room, and 1 at the end. */
const along = (from: number, room: number, end: number): number => Math.max(0, from + room * end);
const put = ({ style }: HTMLElement, { x, y, width, height, scale }: Placed) =>
  Object.assign(style, {
    width: px(width / scale),
    height: px(height / scale),
    transform: `translate(${px(x)}, ${px(y)}) scale(${String(scale)})`,
  });
const within = (value: number, least: number, most: number): number =>
  Math.max(least, Math.min(most, value));

const ACROSS: Readonly<Record<string, number>> = {
  left: 0,
  topLeft: 0,
  bottomLeft: 0,
  right: 1,
  topRight: 1,
  bottomRight: 1,
};
const DOWN: Readonly<Record<string, number>> = {
  top: 0,
  topLeft: 0,
  topRight: 0,
  bottom: 1,
  bottomLeft: 1,
  bottomRight: 1,
};

/** `fills`: a screen that is smaller than the host is made as large as that. */
export function placeAll(
  host: HTMLElement,
  { scene, layers, fills }: { scene: Scene; layers: readonly Shown[]; fills: boolean },
): void {
  const [back] = layers;
  if (back === undefined) return;
  const all: Placed = { x: 0, y: 0, width: host.clientWidth, height: host.clientHeight, scale: 1 };
  const sizeIn = (id: ThingId, most: number) => {
    const box = boundsOf(scene, id) ?? { width: 1, height: 1 };
    const scale = Math.min(most, all.width / box.width, all.height / box.height);
    return { width: box.width * scale, height: box.height * scale, scale };
  };
  const placeOf = (id: ThingId, around: Placed, side = ''): Placed => {
    const size = sizeIn(id, around.scale);
    return {
      ...size,
      x: along(around.x, around.width - size.width, ACROSS[side] ?? 0.5),
      y: along(around.y, around.height - size.height, DOWN[side] ?? 0.5),
    };
  };
  // Else never larger than it is: a real screen would look like another one. A small one is a sketch, and too small to press
  const { height } = boundsOf(scene, back.id) ?? { height: SMALL };
  const isSketch = !back.isReal && height < SMALL;
  const scale = fills ? Infinity : isSketch ? Math.min(LARGER, SMALL / height) : 1;
  const base = placeOf(back.id, { ...all, scale });
  /** Below what was pressed on the screen behind it, or above that where there is no room. */
  const under = (id: ThingId, at: ThingId, behind: Shown, place: Placed): Placed | undefined => {
    const [corner, box] = [boundsOf(scene, behind.id), behind.boxIn(scene, at)];
    if (corner === undefined || box === undefined) return undefined;
    const size = sizeIn(id, base.scale);
    const from = minus(box, corner);
    const [left, top] = [place.x + from.x * place.scale, place.y + from.y * place.scale];
    const below = top + box.height * place.scale;
    const isRoom = below + size.height <= base.y + base.height || top - size.height < base.y;
    return {
      ...size,
      x: within(left, base.x, base.x + base.width - size.width),
      y: within(isRoom ? below : top - size.height, base.y, base.y + base.height - size.height),
    };
  };
  // The shade has the corners of what is drawn; a real screen has none that we know of
  const shape = 'real' in back.frame.dataset ? undefined : scene.placed.get(back.id)?.shape;
  const isRound = shape !== undefined && shape.look.rounded && canRound(shape.shape);
  const borderRadius = isRound ? radiusRule(shape) : '0px';
  let behind: { layer: Shown; place: Placed } | undefined;
  layers.forEach((layer) => {
    const { by, at } = layer.step;
    const beside =
      by?.side === 'under' && at !== undefined && behind !== undefined
        ? under(layer.id, at, behind.layer, behind.place)
        : undefined;
    const place = layer === back ? base : (beside ?? placeOf(layer.id, base, by?.side));
    put(layer.frame, place);
    behind = { layer, place };
    if (layer.shade === undefined) return;
    put(layer.shade, base);
    Object.assign(layer.shade.style, { borderRadius });
  });
}
