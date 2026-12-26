/**
 * What a thing looks like as numbers and texts for the program that paints with the graphics card. The same order is in
 * `packages/core/painter/src/reading.rs`. Colors, and what a part has from the one around it, are settled here.
 */
import type { Mark } from '../canvas/marks';
import { MIXES } from '../effects';
import { boxOf, matrixOf, pathIn, realOf, type Matrix } from './forms';
import { HEIRED, lookOf, markIn, NotDrawnError, toneIn, type Look } from './looks';

/** Letters of one look beside each other. */
export type Letters = {
  readonly text: string;
  readonly look: Look;
  /** The lines under them and through them. */
  readonly lines?: string;
  /** How far they stand below the ones before. */
  readonly drop: number;
};
/** What the browser draws onto a texture. */
export type Stamped =
  | {
      readonly kind: 'text';
      readonly x: number;
      readonly y: number;
      readonly anchor: string;
      readonly pieces: readonly Letters[];
    }
  | {
      readonly kind: 'image';
      readonly href: string;
      readonly fit: string;
      /** What `feColorMatrix` does with its colors. */
      readonly tone: readonly number[] | undefined;
      readonly box: readonly [x: number, y: number, width: number, height: number];
    };

/** They are used by their names, and drawn nowhere themselves. */
const ASIDE = new Set(['linearGradient', 'radialGradient', 'clipPath', 'filter', 'title', 'defs']);
const CAPS = ['butt', 'round', 'square'];
const JOINS = ['miter', 'round', 'bevel'];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

const referred = (value: string): string | undefined =>
  /^url\(["']?#(?<name>[^"')]+)["']?\)$/u.exec(value)?.groups?.['name'];

/** Of `light-dark(one, other)` the one for the theme. */
export function shade(color: string, isDark: boolean): string {
  if (!color.startsWith('light-dark(')) return color;
  const pair = color.slice('light-dark('.length, -1);
  // A comma in `rgb(…)` parts no colors
  const comma = pair.replaceAll(/\([^()]*\)/gu, (inside) => '_'.repeat(inside.length)).indexOf(',');
  return (isDark ? pair.slice(comma + 1) : pair.slice(0, comma)).trim();
}
const isNothing = (color: string): boolean => color === 'none' || color === 'transparent';

export type Flat = {
  readonly numbers: number[];
  readonly texts: string[];
};
type Writing = Flat & {
  readonly isDark: boolean;
  readonly named: Map<string, Mark>;
  /** Gives the number of a stamp. The mark is the same one while it looks the same. */
  readonly stamp: (of: Mark, stamped: Stamped) => number;
  readonly tone?: readonly number[] | undefined;
};

function writeColor({ numbers, texts, isDark }: Writing, color: string, seen: number): void {
  texts.push(shade(color, isDark).replaceAll('\n', ' '));
  numbers.push(seen);
}
function writePaint(to: Writing, paint: string, seen: number): boolean {
  const { numbers, named, isDark } = to;
  const name = referred(paint);
  if (name === undefined) {
    if (isNothing(shade(paint, isDark)) || seen === 0) {
      numbers.push(0);
      return false;
    }
    numbers.push(1);
    writeColor(to, paint, seen);
    return true;
  }
  const gradient = named.get(name);
  if (gradient?.tag === 'linearGradient')
    numbers.push(2, ...['x1', 'y1', 'x2', 'y2'].map((side) => realOf(gradient.attrs[side])));
  else if (gradient?.tag === 'radialGradient') numbers.push(3);
  else throw new NotDrawnError(`the paint ${paint}`);
  const stops = markIn(gradient.children);
  numbers.push(stops.length);
  stops.forEach(({ attrs }) => {
    numbers.push(realOf(attrs['offset']));
    const stop = String(attrs['stop-color'] ?? 'black');
    const part = seen * realOf(attrs['stop-opacity'], 1);
    if (isNothing(stop)) writeColor(to, '#000', 0);
    else writeColor(to, stop, part);
  });
  return true;
}
/** `--flow: 16px; --time: 500ms; --wait: 0ms; --way: normal`, as `draw/flow.ts` writes it. */
function flowOf(of: Mark): number[] {
  if (of.attrs['data-flow'] === undefined) return [0];
  const said = new Map(
    String(of.attrs['style'] ?? '')
      .split(';')
      .map((one): [string, string] => {
        const [name = '', value = ''] = one.split(':');
        return [name.trim(), value.trim()];
      }),
  );
  const [period = 0, time = 1, wait = 0] = ['--flow', '--time', '--wait'].map((name) =>
    Number.parseFloat(said.get(name) ?? ''),
  );
  return [1, period, time, wait, said.get('--way') === 'reverse' ? 1 : 0];
}

function writeForm(to: Writing, of: Mark, d: string, look: Look): void {
  const { numbers, texts } = to;
  const start = [numbers.length, texts.length] as const;
  numbers.push(2, look['fill-rule'] === 'evenodd' ? 1 : 0);
  texts.push(d.replaceAll('\n', ' '));
  const isFilled = writePaint(to, look.fill, realOf(look['fill-opacity'], 1));
  const width = realOf(look['stroke-width']);
  const isLined = writePaint(
    to,
    width > 0 ? look.stroke : 'none',
    realOf(look['stroke-opacity'], 1),
  );
  if (isLined) {
    const dashes =
      look['stroke-dasharray'] === 'none'
        ? []
        : look['stroke-dasharray'].split(/[\s,]+/u).map(Number);
    numbers.push(
      width,
      realOf(look['stroke-miterlimit'], 4),
      Math.max(0, CAPS.indexOf(look['stroke-linecap'])),
      Math.max(0, JOINS.indexOf(look['stroke-linejoin'])),
      realOf(of.attrs['pathLength']),
      realOf(look['stroke-dashoffset']),
      dashes.length,
      ...dashes,
      ...flowOf(of),
    );
  }
  // Only a pointer finds it
  if (!isFilled && !isLined) [numbers.length, texts.length] = start;
}

const textIn = (of: Mark): string => of.children.filter((one) => typeof one === 'string').join('');
function piecesIn(of: Mark, look: Look): Letters[] {
  return of.children.flatMap((child) => {
    if (typeof child === 'string') return [{ text: child, look, drop: 0 }];
    if (child.tag !== 'tspan' || markIn(child.children).length > 0)
      throw new NotDrawnError('a text in a text');
    const own = lookOf(child, look);
    const lines = child.attrs['text-decoration'];
    return [
      {
        text: textIn(child),
        look: own,
        drop: realOf(child.attrs['dy']),
        ...(lines === undefined ? {} : { lines: String(lines) }),
      },
    ];
  });
}
/** Letters are at most about so wide and high for their size, whatever the font. */
const [WIDEST, HIGHEST, LOWEST] = [1.4, 1.6, 0.8];
function writeText(to: Writing, of: Mark, look: Look): void {
  const pieces = piecesIn(of, look).filter(({ text }) => text !== '');
  if (pieces.length === 0) return;
  const { attrs } = of;
  const [x, y] = [realOf(attrs['x']), realOf(attrs['y'])];
  const anchor = look['text-anchor'];
  const wide = pieces.reduce(
    (sum, { text, look: own }) =>
      sum + text.length * (realOf(own['font-size']) * WIDEST + realOf(own['letter-spacing'])),
    0,
  );
  const size = Math.max(...pieces.map((piece) => realOf(piece.look['font-size'])));
  const drops = pieces.reduce((sum, { drop }) => sum + Math.abs(drop), 0);
  const left =
    x -
    { start: 0, middle: wide / 2, end: wide }[
      anchor === 'middle' || anchor === 'end' ? anchor : 'start'
    ];
  const number = to.stamp(of, { kind: 'text', x, y, anchor, pieces });
  const [top, bottom] = [y - size * HIGHEST - drops, y + size * LOWEST + drops];
  to.numbers.push(3, number, size, left - size, top, wide + 2 * size, bottom - top);
}
function writeImage(to: Writing, of: Mark): void {
  const { href, preserveAspectRatio } = of.attrs;
  const box = boxOf(of);
  // One from elsewhere may not be read by a page, and so not be painted
  if (typeof href !== 'string' || !/^(?:data|blob):/u.test(href))
    throw new NotDrawnError('a picture');
  if (box[2] <= 0 || box[3] <= 0) return;
  const fit = String(preserveAspectRatio ?? 'xMidYMid meet');
  to.numbers.push(3, to.stamp(of, { kind: 'image', href, fit, box, tone: to.tone }), 0, ...box);
}

/** The number of the way in which its colors mix with those below: 0 is the usual one. */
function mixOf({ style }: Mark['attrs']): number {
  const name = /mix-blend-mode:\s*(?<name>[\w-]+)/u.exec(String(style ?? ''))?.groups?.['name'];
  return Math.max(0, MIXES.map(String).indexOf(name ?? 'normal'));
}
function writeFilter(to: Writing, value: string | number | undefined): void {
  const filter = to.named.get(referred(String(value ?? '')) ?? '');
  const [first, ...others] = markIn(filter?.children ?? []);
  if (value === undefined) to.numbers.push(0);
  else if (first?.tag === 'feGaussianBlur' && others.length === 0)
    to.numbers.push(1, realOf(first.attrs['stdDeviation']));
  else if (first?.tag === 'feDropShadow' && others.length === 0) {
    const { attrs } = first;
    to.numbers.push(2, ...['dx', 'dy', 'stdDeviation'].map((name) => realOf(attrs[name])));
    writeColor(to, String(attrs['flood-color'] ?? 'black'), realOf(attrs['flood-opacity'], 1));
  } else throw new NotDrawnError('a filter');
}
/** The form that a part is cut to, and how its inside is told. */
type Clip = { readonly d: string; readonly rule: string } | undefined;
function clipOf({ named }: Writing, value: string | number | undefined): Clip {
  if (value === undefined) return undefined;
  const forms = markIn(named.get(referred(String(value)) ?? '')?.children ?? []);
  const [form] = forms;
  const d = form && pathIn(form, matrixOf(form.attrs['transform']));
  if (form === undefined || d === undefined || forms.length > 1) throw new NotDrawnError('a clip');
  return { d, rule: String(form.attrs['clip-rule'] ?? 'nonzero') };
}

/** An inner picture shows nothing beside its own room. */
function roomOf(of: Mark): { at: Matrix; clip: Clip } {
  if (of.tag !== 'svg') return { at: IDENTITY, clip: undefined };
  if (of.attrs['viewBox'] !== undefined) throw new NotDrawnError('a picture with a view');
  const [x, y, width, height] = boxOf(of);
  const d = `M0 0H${String(width)}V${String(height)}H0Z`;
  return { at: [1, 0, 0, 1, x, y], clip: { d, rule: 'nonzero' } };
}

function writePart(to: Writing, of: Mark, around: Look): void {
  const { tag, attrs } = of;
  if (ASIDE.has(tag)) return;
  const look = lookOf(of, around);
  const { opacity, transform } = attrs;
  const tone = toneIn(to.named.get(referred(String(attrs['filter'] ?? '')) ?? ''));
  const filter = tone === undefined ? attrs['filter'] : undefined;
  const room = roomOf(of);
  const clip = clipOf(to, attrs['clip-path']) ?? room.clip;
  const at = transform === undefined ? room.at : matrixOf(transform);
  const mix = mixOf(attrs);
  const isGroup =
    at !== IDENTITY ||
    opacity !== undefined ||
    filter !== undefined ||
    clip !== undefined ||
    mix > 0;
  if (isGroup) {
    to.numbers.push(1, ...at, realOf(opacity, 1), mix, clip === undefined ? 0 : 1);
    if (clip !== undefined) {
      to.texts.push(clip.d);
      to.numbers.push(clip.rule === 'evenodd' ? 1 : 0);
    }
    writeFilter(to, filter);
  }
  if (tag === 'text') writeText(to, of, look);
  else if (tag === 'image') writeImage(to, of);
  else if (tag === 'g' || tag === 'a' || tag === 'svg')
    markIn(of.children).forEach((child) => {
      writePart(tone === undefined ? to : { ...to, tone }, child, look);
    });
  else {
    const d = pathIn(of);
    if (d === undefined) throw new NotDrawnError(`the element ${tag}`);
    writeForm(to, of, d, look);
  }
  if (isGroup) to.numbers.push(0);
}

function nameParts(of: Mark, named: Map<string, Mark>): void {
  const { id } = of.attrs;
  if (typeof id === 'string' && !named.has(id)) named.set(id, of);
  markIn(of.children).forEach((child) => {
    nameParts(child, named);
  });
}

/** Writes the thing behind the others. Throws `NotDrawnError` where something in it cannot be painted. */
export function writeThing(
  to: Flat,
  number: number,
  of: Mark,
  how: Pick<Writing, 'isDark' | 'stamp'>,
): void {
  const named = new Map<string, Mark>();
  nameParts(of, named);
  to.numbers.push(number);
  writePart({ ...to, ...how, named }, of, HEIRED);
  to.numbers.push(0);
}
