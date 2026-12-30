/**
 * Forms that a file brings along: `stencil(…)` as the name of a shape, with the steps of a pen in it as packed XML. In
 * `.drawio` files that is how somebody's own shapes are kept, and we keep the shapes of other programs in the same way.
 */
import { type Color, NO_COLOR } from '../brands';
import type { Point } from '../canvas/geometry';
import { colorOf } from '../file/color';
import { numberOf } from '../file/find';
import { inflate, stored } from '../file/inflate';
import { elementsOf, parseXml, writeXml, type XmlElement } from '../file/xml';
import { arcTo } from './arcs';
import { box, type Form, type Own, type Part, type Pen } from './form';
import { CLOSE, curve, ellipse, jump, line, mapped, rounded, type Path } from './path';

const NAME = /^stencil\((?<packed>[\w+/=-]+)\)$/u;
/** A form that is longer than this as text is not drawn. */
const MOST = 2_000_000;

const n = (element: XmlElement, name: string): number => numberOf(element.attrs[name], 0);

function pathIn(path: XmlElement): Path {
  const moves: Path[number][] = [];
  let at: Point = { x: 0, y: 0 };
  let start = at;
  elementsOf(path).forEach((step) => {
    const to = { x: n(step, 'x'), y: n(step, 'y') };
    if (step.name === 'close') {
      moves.push(CLOSE);
      at = start;
      return;
    }
    if (step.name === 'move') {
      moves.push(jump(to.x, to.y));
      start = to;
    } else if (step.name === 'line') moves.push(line(to.x, to.y));
    else if (step.name === 'arc') {
      const [rx, ry, turn] = [n(step, 'rx'), n(step, 'ry'), n(step, 'x-axis-rotation')];
      const [large, clockwise] = [n(step, 'large-arc-flag') === 1, n(step, 'sweep-flag') === 1];
      moves.push(...arcTo(at, { rx, ry, turn, large, clockwise }, to));
    } else if (step.name === 'quad') {
      const [one, end] = [
        { x: n(step, 'x1'), y: n(step, 'y1') },
        { x: n(step, 'x2'), y: n(step, 'y2') },
      ];
      const near = (from: Point): [number, number] => [
        from.x + ((one.x - from.x) * 2) / 3,
        from.y + ((one.y - from.y) * 2) / 3,
      ];
      moves.push(curve(...near(at), ...near(end), end.x, end.y));
      at = end;
      return;
    } else if (step.name === 'curve') {
      const end = { x: n(step, 'x3'), y: n(step, 'y3') };
      moves.push(curve(n(step, 'x1'), n(step, 'y1'), n(step, 'x2'), n(step, 'y2'), end.x, end.y));
      at = end;
      return;
    } else return;
    at = to;
  });
  return moves;
}

/** What a step puts down to be painted; nothing for one that only says how. */
function figureIn(step: XmlElement): Path | undefined {
  if (step.name === 'path') return pathIn(step);
  const [x, y, w, h] = [n(step, 'x'), n(step, 'y'), n(step, 'w'), n(step, 'h')];
  if (step.name === 'ellipse') return ellipse(x, y, w, h);
  const isRound = step.name === 'roundrect';
  if (step.name !== 'rect' && !isRound) return undefined;
  const put = mapped(box(w, h), (point) => ({ x: point.x + x, y: point.y + y }));
  const part = numberOf(step.attrs['arcsize'], 10) / 100;
  return isRound ? rounded(put, Math.min(w, h) * Math.min(0.5, part)) : put;
}

type Brush = { readonly own: Own; readonly pen: Pen };
const PLAIN: Brush = { own: {}, pen: {} };

/** `stroke` and the like stand for the colors of the shape itself. */
const paintOf = (step: XmlElement): Color | undefined => {
  const color = step.attrs['color'] ?? '';
  return /^(?:fill|stroke|font|label|swimlane)/iu.test(color)
    ? undefined
    : (colorOf(color) ?? NO_COLOR);
};
function dipped(brush: Brush, step: XmlElement): Brush {
  const { own, pen } = brush;
  if (step.name === 'fillcolor') return { pen, own: { ...own, fill: paintOf(step) } };
  if (step.name === 'strokecolor') return { pen, own: { ...own, stroke: paintOf(step) } };
  if (step.name === 'alpha')
    return { pen, own: { ...own, opacity: Math.max(0, Math.min(1, n(step, 'alpha'))) } };
  if (step.name === 'strokewidth')
    return { own, pen: { ...pen, exact: Math.max(0, n(step, 'width')) } };
  if (step.name === 'dashed')
    return { own, pen: { ...pen, dash: n(step, 'dashed') === 1 ? [3, 3] : [] } };
  if (step.name === 'dashpattern') {
    const dash = (step.attrs['pattern'] ?? '').split(' ').map(Number);
    return dash.every((length) => length > 0 && length < 1000)
      ? { own, pen: { ...pen, dash } }
      : brush;
  }
  return brush;
}

const PAINTS: Readonly<Record<string, Part['as']>> = {
  fillstroke: 'paper',
  fill: 'plain',
  stroke: 'ink',
};

/** What the steps paint, one figure after the other. `before` is what already lies there to be painted. */
function painted(steps: readonly XmlElement[], before: Path | undefined, first: Brush): Part[] {
  const parts: Part[] = [];
  const saved: Brush[] = [];
  let [figure, brush] = [before, first];
  steps.forEach((step) => {
    const as = PAINTS[step.name];
    if (as !== undefined) {
      if (figure !== undefined) parts.push({ path: figure, as, ...brush });
    } else if (step.name === 'save') saved.push(brush);
    else if (step.name === 'restore') brush = saved.pop() ?? first;
    else {
      figure = figureIn(step) ?? figure;
      brush = dipped(brush, step);
    }
  });
  return parts;
}

function formIn(text: string): Form {
  const shape = parseXml(text);
  const wide = Math.max(1e-6, numberOf(shape.attrs['w'], 100));
  const high = Math.max(1e-6, numberOf(shape.attrs['h'], 100));
  const [behind, before] = ['background', 'foreground'].map((name) =>
    elementsOf(shape, name).flatMap((one) => elementsOf(one)),
  );
  const edge = (behind ?? []).flatMap((step) => figureIn(step) ?? []);
  const exact = numberOf(shape.attrs['strokewidth'], Number.NaN);
  const first: Brush = Number.isNaN(exact) ? PLAIN : { own: {}, pen: { exact } };
  const under = painted(behind ?? [], undefined, first);
  const parts = [...under, ...painted(before ?? [], edge.length === 0 ? undefined : edge, first)];
  const isFixed = shape.attrs['aspect'] === 'fixed';
  const sized = (path: Path, width: number, height: number): Path => {
    const [x, y] = [width / wide, height / high];
    const least = Math.min(x, y);
    if (!isFixed) return mapped(path, (point) => ({ x: point.x * x, y: point.y * y }));
    const [left, top] = [(width - wide * least) / 2, (height - high * least) / 2];
    return mapped(path, (point) => ({ x: left + point.x * least, y: top + point.y * least }));
  };
  const scaled = (pen: Pen | undefined, width: number, height: number): Pen | undefined =>
    pen?.exact === undefined
      ? pen
      : { ...pen, exact: pen.exact * Math.min(width / wide, height / high) };
  const asDrawn = (part: Part, width: number, height: number): Part => ({
    ...part,
    path: sized(part.path, width, height),
    pen: scaled(part.pen, width, height),
  });
  return {
    outline: box,
    isBare: true,
    ...(edge.length === 0 ? {} : { edge: (w, h) => sized(edge, w, h) }),
    on: (w, h) => parts.map((part) => asDrawn(part, w, h)),
  };
}

function textIn(packed: string): string {
  const binary = atob(packed.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
  const text = new TextDecoder().decode(inflate(bytes, MOST));
  // Packed with or without `encodeURIComponent` before it
  return text.startsWith('%3C') ? decodeURIComponent(text) : text;
}

const known = new Map<string, Form | undefined>();
/** More than one drawing has: then all are read again. */
const KEPT = 2000;
/** The form in the name; nothing when there is none, or a damaged one. */
export function stencilIn(shape: string): Form | undefined {
  if (!shape.startsWith('stencil(')) return undefined;
  if (known.has(shape)) return known.get(shape);
  let form: Form | undefined;
  try {
    const packed = NAME.exec(shape)?.groups?.['packed'];
    form = packed === undefined ? undefined : formIn(textIn(packed));
  } catch {
    // Drawn as a rectangle, like a name that we do not know
  }
  if (known.size >= KEPT) known.clear();
  known.set(shape, form);
  return form;
}

/** The name of a shape for a form that is written in XML. */
export function stencilOf(shape: XmlElement): string {
  let binary = '';
  stored(new TextEncoder().encode(encodeURIComponent(writeXml(shape)))).forEach((byte) => {
    binary += String.fromCodePoint(byte);
  });
  return `stencil(${btoa(binary)})`;
}
