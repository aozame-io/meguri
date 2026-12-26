/** The outlines of a shape as a form of ours where it is one, and else as steps of a pen that the shape takes along. */
import type { Point } from '../canvas/geometry';
import { tidy } from '../canvas/marks';
import { el, type XmlElement } from '../file/xml';
import { flattened, roundedCorners, strokesOf, type Move, type Path } from '../shapes/path';
import { stencilOf } from '../shapes/stencil';
import type { Outline } from './geometry';

export type Drawn = {
  readonly shape: string;
  readonly isFilled: boolean;
  readonly isDrawn: boolean;
  readonly params: Readonly<Record<string, number>>;
  readonly rounded: boolean;
};
type Size = { readonly width: number; readonly height: number };

const isClosed = (stroke: Path): boolean => stroke.at(-1)?.by === 'close';
const cornersOf = (stroke: Path): Point[] =>
  stroke.flatMap((move) => (move.by === 'close' ? [] : [move.to]));
const isStraight = (stroke: Path): boolean => stroke.every(({ by }) => by !== 'curve');

/** Whether the corners are those of the form, wherever one begins and whichever way one goes around. */
function isForm(corners: readonly Point[], form: readonly Point[], near: number): boolean {
  const isNear = (a: Point | undefined, b: Point | undefined): boolean =>
    a !== undefined && b !== undefined && Math.hypot(a.x - b.x, a.y - b.y) <= near;
  const count = form.length;
  if (corners.length !== count) return false;
  return [1, -1].some((way) =>
    form.some((_, from) =>
      corners.every((corner, i) =>
        isNear(corner, form[(((from + way * i) % count) + count) % count]),
      ),
    ),
  );
}

/** A rectangle with the same quarter circle at each corner: how large that is. */
function cornerOf(stroke: Path, { width, height }: Size, near: number): number | undefined {
  const points = cornersOf(stroke).filter(
    (point, i, all) =>
      i === 0 || Math.hypot(point.x - (all[i - 1]?.x ?? 0), point.y - (all[i - 1]?.y ?? 0)) > near,
  );
  if (stroke.filter(({ by }) => by === 'curve').length !== 4 || points.length < 8) return undefined;
  const [first] = points.filter(({ y }) => y <= near).map(({ x }) => Math.min(x, width - x));
  if (first === undefined || first <= near) return undefined;
  const isOn = points.every(({ x, y }) => {
    const [across, down] = [Math.min(x, width - x), Math.min(y, height - y)];
    return (
      (across <= near && Math.abs(down - first) <= near) ||
      (down <= near && Math.abs(across - first) <= near)
    );
  });
  return isOn ? first : undefined;
}

const PLAIN = { params: {}, rounded: false } as const;

function known(
  path: Path,
  size: Size,
  rounding: number,
): Pick<Drawn, 'shape' | 'params' | 'rounded'> | undefined {
  const strokes = strokesOf(path);
  const [stroke] = strokes;
  if (stroke === undefined || strokes.length > 1 || !isClosed(stroke)) return undefined;
  const { width: w, height: h } = size;
  const near = Math.max(0.05, Math.min(w, h) * 0.005);
  const roundBy = (radius: number): Pick<Drawn, 'params' | 'rounded'> =>
    radius <= near
      ? PLAIN
      : { rounded: true, params: { arcSize: tidy(Math.min(50, (radius / Math.min(w, h)) * 100)) } };
  if (isStraight(stroke)) {
    const corners = cornersOf(stroke).filter(
      ({ x, y }, i, all) =>
        i === 0 || Math.hypot(x - (all[i - 1]?.x ?? 0), y - (all[i - 1]?.y ?? 0)) > near,
    );
    const at = (x: number, y: number): Point => ({ x: x * w, y: y * h });
    if (isForm(corners, [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], near))
      return { shape: 'rectangle', ...roundBy(rounding) };
    if (rounding === 0 && isForm(corners, [at(0.5, 0), at(1, 0.5), at(0.5, 1), at(0, 0.5)], near))
      return { shape: 'rhombus', ...PLAIN };
    return undefined;
  }
  const ring = flattened(stroke);
  const isRound = ring.every(({ x, y }) => {
    const [across, down] = [(x - w / 2) / (w / 2), (y - h / 2) / (h / 2)];
    return Math.abs(Math.hypot(across, down) - 1) < 0.02;
  });
  // All points of a piece that is cut off an ellipse are on that too
  const isRing = isRound && Math.abs(areaOf(ring)) / 2 > 0.95 * (Math.PI / 4) * w * h;
  if (isRing) return { shape: 'ellipse', ...PLAIN };
  const corner = cornerOf(stroke, size, near);
  return corner === undefined ? undefined : { shape: 'rectangle', ...roundBy(corner) };
}

const areaOf = (points: readonly Point[]): number =>
  points.reduce((sum, { x, y }, i) => {
    const next = points[(i + 1) % points.length] ?? { x, y };
    return sum + x * next.y - next.x * y;
  }, 0);
function isInside({ x, y }: Point, around: readonly Point[]): boolean {
  let isIn = false;
  // oxlint-disable-next-line no-restricted-syntax -- asked for every ring and every other one in it
  for (let i = 0; i < around.length; i += 1) {
    const [a, b] = [around[i], around[(i + 1) % around.length]];
    if (a === undefined || b === undefined || a.y > y === b.y > y) continue;
    if (x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) isIn = !isIn;
  }
  return isIn;
}
function backwards(stroke: Path): Move[] {
  const out: Move[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- goes from the last move to the first, and looks at the one before
  for (let i = stroke.length - 1; i >= 0; i -= 1) {
    const [move, before] = [stroke[i], stroke[i - 1]];
    if (move === undefined || move.by === 'close') continue;
    if (out.length === 0) out.push({ by: 'jump', to: move.to });
    if (before === undefined || before.by === 'close') continue;
    out.push(
      move.by === 'curve'
        ? { by: 'curve', one: move.two, two: move.one, to: before.to }
        : { by: 'line', to: before.to },
    );
  }
  return [...out, { by: 'close' }];
}
/** With more rings than this in one shape, looking at each pair of them takes too long. */
const MOST_RINGS = 200;
/** A ring in another one is a hole. A pen leaves it open only when it goes around the other way. */
function withHoles(strokes: readonly Path[]): Path[] {
  if (strokes.length < 2 || strokes.length > MOST_RINGS) return [...strokes];
  const rings = strokes.map((stroke) => ({ stroke, points: flattened(stroke) }));
  return rings.map(({ stroke, points }, i) => {
    const [first] = points;
    if (first === undefined) return stroke;
    const depth = rings.filter((other, at) => at !== i && isInside(first, other.points)).length;
    return areaOf(points) > 0 === (depth % 2 === 0) ? stroke : backwards(stroke);
  });
}

const n = (value: number): string => String(tidy(value));
const stepOf = (move: Move): XmlElement => {
  if (move.by === 'close') return el('close', {});
  const { x, y } = move.to;
  if (move.by !== 'curve') return el(move.by === 'jump' ? 'move' : 'line', { x: n(x), y: n(y) });
  const { one, two } = move;
  return el('curve', {
    x1: n(one.x),
    y1: n(one.y),
    x2: n(two.x),
    y2: n(two.y),
    x3: n(x),
    y3: n(y),
  });
};
const pathAs = (path: Path): XmlElement => el('path', {}, path.map(stepOf));

function stencil(filled: Path, drawn: Path, { width, height }: Size): string {
  const isSame = JSON.stringify(filled) === JSON.stringify(drawn);
  const steps = isSame
    ? [el('fillstroke', {})]
    : [
        ...(filled.length === 0 ? [] : [el('fill', {})]),
        ...(drawn.length === 0 ? [] : [pathAs(drawn), el('stroke', {})]),
      ];
  const size = { w: n(Math.max(width, 0.01)), h: n(Math.max(height, 0.01)) };
  return stencilOf(
    el('shape', { ...size, aspect: 'variable', strokewidth: 'inherit' }, [
      ...(filled.length === 0 ? [] : [el('background', {}, [pathAs(filled)])]),
      el('foreground', {}, steps),
    ]),
  );
}

/** Corners as round as the shape says, where straight pieces meet. */
const softened = (stroke: Path, radius: number): Path =>
  radius > 0 && isStraight(stroke) && stroke.length > 2
    ? roundedCorners(cornersOf(stroke), radius, { isClosed: isClosed(stroke) })
    : stroke;

/** `rounding` is how round the corners are. Nothing when nothing of the shape is seen. */
export function formFor(
  outlines: readonly Outline[],
  size: Size,
  rounding: number,
): Drawn | undefined {
  if (outlines.length === 0) return undefined;
  const [only] = outlines;
  const isFilled = outlines.some((one) => one.isFilled && strokesOf(one.path).some(isClosed));
  const isDrawn = outlines.some((one) => one.isDrawn);
  if (only !== undefined && outlines.length === 1) {
    const form = known(only.path, size, rounding);
    if (form !== undefined) return { ...form, isFilled, isDrawn };
  }
  const strokesFor = (of: (one: Outline) => boolean): Path[] =>
    outlines
      .filter(of)
      .flatMap(({ path }) => strokesOf(path))
      .map((stroke) => softened(stroke, rounding));
  // An open one has no inside
  const filled = withHoles(strokesFor((one) => one.isFilled).filter(isClosed)).flat();
  const all = strokesFor((one) => one.isDrawn);
  const drawn = (all.every(isClosed) ? withHoles(all) : all).flat();
  if (filled.length === 0 && drawn.length === 0) return undefined;
  return { ...PLAIN, shape: stencil(filled, drawn, size), isFilled, isDrawn };
}
