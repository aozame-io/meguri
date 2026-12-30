/** What the readers draw on: shapes at places that they have worked out, each under the name that the text has for it. */
import { NO_COLOR, type Color, type ThingId } from '../brands';
import type { Box, Point } from '../canvas/geometry';
import { broken, guessed, type Measure } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { newLine, newShape } from '../file/fresh';
import {
  endAt,
  endOn,
  richOf,
  TEXT_LOOK,
  type Line,
  type Shape,
  type TextLook,
  type Thing,
} from '../model';
import { looked, written } from '../written/looked';
import type { SketchLook } from '../written/sketch';
import type { Home } from '../written/things';

/** Fills with the line around each, one after the other. */
const COLORS: readonly { readonly fill: Color; readonly stroke: Color }[] = [
  { fill: '#d6e8fb', stroke: '#1f5fbf' },
  { fill: '#d8f0dc', stroke: '#1e7a3c' },
  { fill: '#fdeccf', stroke: '#b45f06' },
  { fill: '#e6defa', stroke: '#6b3fc4' },
  { fill: '#fadcdf', stroke: '#c0303d' },
  { fill: '#d3f1f0', stroke: '#0f766e' },
];
export const colorsAt = (i: number): { readonly fill: Color; readonly stroke: Color } =>
  COLORS[i % COLORS.length] ?? { fill: '#ffffff', stroke: '#000000' };
/** Only letters. */
export const NO_LOOK = { fill: NO_COLOR, stroke: NO_COLOR } as const satisfies SketchLook;
const TITLE_TEXT = {
  size: 18,
  bold: true,
  wraps: false,
} as const satisfies Partial<TextLook>;
/** From the top of a title to what is below it. */
const TITLE_ROOM = 40;

type Drawn = {
  readonly look?: SketchLook | undefined;
  readonly text?: Partial<TextLook> | undefined;
  /** What it lies in. */
  readonly parent?: Shape | undefined;
  readonly rounded?: boolean | undefined;
  /** The color of a column below its title. */
  readonly body?: Color | undefined;
  readonly change?: Partial<Shape> | undefined;
};
export type Sheet = {
  readonly things: Thing[];
  readonly measure: Measure;
  /** `box` is on the sheet, whatever the shape lies in. */
  readonly draw: (key: string, form: string, box: Box, label: string, drawn?: Drawn) => Shape;
  /** A line that is joined with nothing. */
  readonly rule: (
    key: string,
    points: readonly Point[],
    look?: SketchLook,
    /** Whether its corners are round. */
    isRound?: boolean,
  ) => Line;
  /** One between two shapes. */
  readonly join: (
    key: string,
    from: Shape,
    to: Shape,
    label: string,
    change?: Partial<Line>,
    look?: SketchLook,
  ) => Line;
};
export function sheetFor(home: Home): Sheet {
  const { layer, measure = guessed } = home;
  const things: Thing[] = [];
  const corners = new Map<ThingId, Point>();
  const keep = <T extends Shape | Line>(key: string, thing: T): T => {
    home.name?.(thing.id, key);
    things.push(thing);
    return thing;
  };
  return {
    things,
    measure,
    draw(key, form, box, label, { look, text, parent, rounded, body, change } = {}) {
      const corner = corners.get(parent?.id ?? layer) ?? { x: 0, y: 0 };
      const own = { ...box, x: box.x - corner.x, y: box.y - corner.y };
      const shape = looked(written(newShape(form, parent?.id ?? layer, own), label, text), look);
      corners.set(shape.id, box);
      const isRound = rounded ?? shape.look.rounded;
      return keep(key, { ...shape, ...change, look: { ...shape.look, rounded: isRound, body } });
    },
    rule(key, points, look, isRound = false) {
      const [first = { x: 0, y: 0 }, last = first] = [points[0], points.at(-1)];
      const line = newLine(layer, endOn(first), endOn(last), 'straight');
      const none = { ...line.end, head: 'none' };
      const via = points.slice(1, -1);
      return keep(
        key,
        looked(
          { ...line, via, start: none, end: none, look: { ...line.look, rounded: isRound } },
          look,
        ),
      );
    },
    join(key, from, to, label, change, look) {
      const line = newLine(layer, endAt(from.id), endAt(to.id), home.route);
      return keep(key, looked({ ...line, text: richOf(label), ...change }, look));
    },
  };
}

/** How high a text gets when its lines are broken at that width. */
export const highFor = (
  measure: Measure,
  label: string,
  width: number,
  change: Partial<TextLook> = {},
): number =>
  Math.ceil(heightOf(broken(richOf(label), { ...TEXT_LOOK, ...change }, measure, width)));
/** The title above all, when there is one. What comes below it begins there. */
export function titled(
  { draw, measure }: Sheet,
  title: string | undefined,
  width: number,
): { top: number; shape: Shape | undefined } {
  if (title === undefined) return { top: 0, shape: undefined };
  const wide = Math.max(width, Math.ceil(measure(title, { ...TEXT_LOOK, ...TITLE_TEXT })) + 8);
  const box = { x: Math.round((width - wide) / 2), y: 0, width: wide, height: 28 };
  const shape = draw('title', 'text', box, title, {
    look: NO_LOOK,
    text: { ...TITLE_TEXT, align: 'center', valign: 'middle' },
  });
  return { top: TITLE_ROOM, shape };
}
