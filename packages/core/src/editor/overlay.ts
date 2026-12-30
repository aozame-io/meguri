/** What lies over the drawing while it is edited: frames, handles and guides. In pixels of the screen, at every zoom. */
import { NO_THING, type ThingId } from '../brands';
import type { Gap } from '../canvas/gaps';
import { add, boxAround, grow, middle, turned, type Box, type Point } from '../canvas/geometry';
import { cursorOf, handleAt, HANDLES, isHandle, type Handle } from '../canvas/handles';
import { mark, type Mark } from '../canvas/marks';
import type { GuideLine } from '../canvas/snapping';
import { toScreen, type Size, type View } from '../canvas/view';
import type { Only } from '../database/only';
import { wholePicture } from '../draw/pictureMarks';
import { boundsOfAll, type Scene } from '../draw/scene';
import { isBareText, seenBox } from '../draw/textBounds';
import { isInForm } from '../form/paper';
import type { GuideAxis } from '../pageGuides';
import { wholeOf } from '../picture';
import type { Way } from '../shapes/knots';
import { cornersOn, type Placed } from '../shapes/place';
import { spotOf } from '../shapes/tables';
import { blendMarks, type Blended } from './blending';
import { frameMarks } from './columnMarks';
import { foldSigns } from './foldSigns';
import { gapMarks, saidBelow, wayMarks, type Gaps } from './gapMarks';
import { glowMarks, type Glow } from './glowMarks';
import { grip, reachOf } from './grips';
import { knotMarks } from './knotMarks';
import { lineHandles } from './lineHandles';
import { pieceMarks, type Pieced } from './pieces';
import { ownPorts, portMarks } from './ports';
import { problemMarks } from './problemMarks';
import { leverMarks } from './pulling';
import { guideMarks, rulerMarks } from './rulerMarks';
import type { Shaped } from './shaping';
import { AWAY, sideArrows, type Frame } from './sideArrows';
import type { Prompts } from './slotMarks';

export type Guides = {
  /** The guide line that is held now, and the pointer on the screen. */
  readonly ruled?: { axis: GuideAxis; to: number; at: Point } | undefined;
  /** The same gaps on both sides of what is dragged, or in a row with it. */
  readonly spaces?: readonly Gap[] | undefined;
  /** How large what is dragged is now, or how far it is turned: said below it. */
  readonly says?: string | undefined;
  /** How far something is from what is chosen. */
  readonly gaps?: Gaps | undefined;
  /** What is being drawn with the pen, on the sheet. */
  readonly pen?: Way | undefined;
  /** The frame that is being drawn around things, on the sheet. */
  readonly marquee?: Box | undefined;
  /** Where the hand goes around something, or with a width where it rubs something out. On the sheet. */
  readonly trail?: { readonly points: readonly Point[]; readonly width?: number } | undefined;
  /** The shape that a line would end at. */
  readonly target?: Placed | undefined;
  /** The shape that the app does not let the line end at. */
  readonly refused?: Placed | undefined;
  /** The container that what is dragged would go into. */
  readonly home?: Placed | undefined;
  /** Along these what is dragged lines up with something. */
  readonly lines?: readonly GuideLine[] | undefined;
};
export type OverlayOptions = {
  scene: Scene;
  view: View;
  selection: readonly ThingId[];
  glows?: readonly Glow[];
  /** Whether a thing is near enough to what is in sight to be drawn. */
  seen: (id: ThingId) => boolean;
  guides: Guides;
  /** The shape whose points are shown in place of its handles. */
  shaped: Shaped | undefined;
  /** The picture that is being cut: all of it is seen, and the handles cut. */
  pieced: Pieced | undefined;
  /** The gradient that is pulled, with handles of its own. */
  blended?: Blended | undefined;
  cropped: Placed | undefined;
  /** Handles are left out while something is dragged or typed, and for a drawing that is only read. */
  handles: boolean;
  /** Whether something may come after what is chosen: else it has no arrows. */
  goesOn?: boolean;
  /** What the app says is wrong. */
  problems?: readonly ThingId[];
  /** Whether components have their names over them, and frames their columns. */
  names: boolean;
  /** What an empty place on a slide says. */
  prompts: Prompts;
  /** How large the drawing is on the screen, while it has rulers and guide lines. */
  ruled: Size | undefined;
  /** A finger needs more to hit than a mouse. */
  touch: boolean;
  /** Tables are as large as their texts, and stand upright. Where only places change, there is nothing to pull at but the bends of a line. */
  only?: Only | undefined;
};

const text = (points: readonly Point[]): string =>
  points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function frameOf(scene: Scene, view: View, selection: readonly ThingId[]): Frame | undefined {
  const only = selection.length === 1 ? scene.placed.get(selection[0] ?? NO_THING) : undefined;
  const box = only?.box ?? boundsOfAll(scene, selection);
  if (box === undefined) return undefined;
  const corner = toScreen(view, box);
  return {
    box: { ...corner, width: box.width * view.scale, height: box.height * view.scale },
    rotation: only?.rotation ?? 0,
  };
}

const SMALL = 28;
const visible = (handle: Handle, { width, height }: Box): boolean => {
  const [across, down] = HANDLES[handle];
  if (across === 0) return width >= SMALL;
  if (down === 0) return height >= SMALL;
  return true;
};

/** Far enough apart that there is a place between the handles to take a small thing by. */
function roomy({ box, rotation }: Frame, touch: boolean): Frame {
  const least = 2 * reachOf(touch) + 20;
  const [across, down] = [box.width, box.height].map((size) => Math.max(0, (least - size) / 2));
  if (across === undefined || down === undefined || across + down === 0) return { box, rotation };
  const { x, y, width, height } = box;
  return {
    box: { x: x - across, y: y - down, width: width + 2 * across, height: height + 2 * down },
    rotation,
  };
}

function sizeHandles({ box, rotation }: Frame, touch: boolean): Mark[] {
  const center = middle(box);
  return Object.keys(HANDLES).flatMap((name) => {
    if (!isHandle(name) || !visible(name, box)) return [];
    const at = turned(handleAt(box, name), center, rotation);
    const square = mark('rect', {
      x: at.x - 4,
      y: at.y - 4,
      width: 8,
      height: 8,
      rx: 2,
      'data-part': 'handle',
      transform:
        rotation === 0
          ? undefined
          : `rotate(${String(rotation)} ${at.x.toFixed(1)} ${at.y.toFixed(1)})`,
    });
    const cursor = `cursor: ${cursorOf(name, rotation)}`;
    return [grip(at, { 'data-handle': name, style: cursor }, touch, square)];
  });
}

function turnHandle({ box, rotation }: Frame, touch: boolean): Mark {
  const away = touch ? AWAY + 6 : AWAY - 4;
  const flat = add(handleAt(box, 'ne'), { x: away, y: -away });
  const at = turned(flat, middle(box), rotation);
  return grip(
    at,
    { 'data-turn': '' },
    touch,
    mark('path', {
      d: 'M5 -3.5 A6 6 0 1 0 6 0 M5.5 -8 V-3.2 H0.8',
      'data-part': 'turn',
      transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`,
    }),
  );
}

function outline({ scene, view }: OverlayOptions, id: ThingId): Mark[] {
  const placed = scene.placed.get(id);
  if (placed !== undefined) {
    const points = text(cornersOn(seenBox(placed)).map((corner) => toScreen(view, corner)));
    return [mark('polygon', { points, 'data-part': 'frame' })];
  }
  const points = scene.lines.get(id)?.points ?? [];
  return [
    mark('polyline', {
      points: text(points.map((one) => toScreen(view, one))),
      'data-part': 'way',
    }),
  ];
}

const isFieldIn = (family: Scene['family'], id: string): boolean => {
  const thing = family.byId.get(id);
  return thing !== undefined && isInForm(family, thing);
};
function handlesOf(options: OverlayOptions): Mark[] {
  const { scene, view, selection, touch, shaped, pieced, blended, cropped } = options;
  if (shaped !== undefined) return knotMarks(shaped.way, { view, touch, ...shaped, divides: true });
  if (pieced !== undefined) return pieceMarks(pieced, view);
  if (blended !== undefined) return blendMarks(blended, view, touch);
  const [only] = selection;
  if (only !== undefined && selection.length === 1 && scene.lines.has(only))
    // Between tables a line finds its way itself, and the panel says what it joins
    return options.only === 'database' ? [] : lineHandles(options, only);
  const hasShape = selection.some((id) => scene.placed.has(id));
  const own = frameOf(scene, view, selection);
  const isBare = selection.every((id) => isBareText(scene.placed.get(id)));
  if (own === undefined || !hasShape || isBare) return [];
  // A form gives its fields their size
  if (selection.every((id) => isFieldIn(scene.family, id))) return [];
  const around = roomy(own, touch);
  if (options.only === 'places') return [];
  if (options.only === 'database')
    return selection.length > 1 || options.goesOn === false
      ? []
      : sideArrows(scene, { view, touch }, only, around);
  const inTable = selection.filter((id) => spotOf(scene.family, scene.family.byId.get(id)));
  // The right and the lower edge of a cell pull its column and its row
  if (inTable.length > 0)
    return selection.length > 1
      ? []
      : sizeHandles(around, touch).filter(({ attrs }) =>
          ['e', 's', 'se'].includes(String(attrs['data-handle'])),
        );
  if (selection.length > 1 || cropped !== undefined) return sizeHandles(around, touch);
  return [
    ...(options.goesOn === false ? [] : sideArrows(scene, { view, touch }, only, around)),
    turnHandle(around, touch),
    ...sizeHandles(around, touch),
    ...leverMarks(scene.placed.get(only ?? NO_THING), view, touch),
  ];
}

/** All of the picture that is being cut, faintly around what is left of it. */
function cutPicture(view: View, { shape, box, rotation }: Placed): Mark {
  const whole = wholeOf(box, shape.crop);
  const center = toScreen(view, middle(box));
  const place = {
    ...toScreen(view, whole),
    width: whole.width * view.scale,
    height: whole.height * view.scale,
  };
  return mark(
    'g',
    { transform: `rotate(${String(rotation)} ${center.x.toFixed(1)} ${center.y.toFixed(1)})` },
    [
      mark('g', { 'data-part': 'whole' }, [wholePicture(shape, place)]),
      mark('rect', { ...place, 'data-part': 'around' }),
    ],
  );
}

const frame = (box: Box, part: string): Mark => mark('rect', { ...box, 'data-part': part });

const trailMark = ({ points, width }: NonNullable<Guides['trail']>, view: View): Mark =>
  mark('polyline', {
    points: text(points.map((point) => toScreen(view, point))),
    'data-part': width === undefined ? 'lasso' : 'eraser',
    'stroke-width': width === undefined ? undefined : width * view.scale,
  });

export function overlayOf(options: OverlayOptions): Mark {
  const { scene, view, selection, guides, handles, touch } = options;
  const { gaps, pen, marquee, trail, target, refused, home, lines = [] } = guides;
  const around = selection.length > 1 ? frameOf(scene, view, selection)?.box : undefined;
  const placeOn = (box: Box): Box =>
    boxAround([
      toScreen(view, box),
      toScreen(view, { x: box.x + box.width, y: box.y + box.height }),
    ]) ?? box;
  const edgeOf = (placed: Placed, part = 'target'): Mark =>
    mark('polygon', {
      points: text(cornersOn(placed).map((corner) => toScreen(view, corner))),
      'data-part': part,
    });
  return mark('g', {}, [
    ...guideMarks(options),
    ...glowMarks(scene, view, options.glows ?? []),
    ...(options.cropped === undefined ? [] : [cutPicture(view, options.cropped)]),
    ...frameMarks(options),
    ...(handles ? foldSigns(options) : []),
    ...selection.filter(options.seen).flatMap((id) => outline(options, id)),
    ...(handles && selection.length === 1
      ? ownPorts(scene.placed.get(selection[0] ?? NO_THING), view)
      : []),
    ...(around === undefined ? [] : [frame(grow(around, 4), 'around')]),
    // A frame with auto layout may have grown under the pointer
    ...(home === undefined ? [] : [edgeOf(scene.placed.get(home.shape.id) ?? home)]),
    ...(target === undefined ? [] : [edgeOf(target), ...portMarks(target, view)]),
    ...(refused === undefined ? [] : [edgeOf(refused, 'refused')]),
    ...problemMarks(options),
    ...lines.map(({ from, to }) =>
      mark('polyline', {
        points: text([from, to].map((point) => toScreen(view, point))),
        'data-part': 'guide',
      }),
    ),
    ...(handles ? handlesOf(options) : []),
    ...(gaps === undefined ? [] : gapMarks(gaps, view)),
    ...wayMarks(guides.spaces ?? [], view),
    ...saidBelow(boundsOfAll(scene, selection), guides.says, view),
    ...(pen === undefined
      ? []
      : knotMarks(pen, { view, touch, knot: pen.knots.length - 1, divides: false })),
    ...(marquee === undefined ? [] : [frame(placeOn(marquee), 'marquee')]),
    ...(trail === undefined ? [] : [trailMark(trail, view)]),
    ...rulerMarks(options),
  ]);
}
