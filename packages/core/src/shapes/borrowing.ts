/** Colors that a file says by a word: that of what a thing lies in, or another one of its own. */
import type { Line, Look, Page, Shape, TextLook, Thing } from '../model';
import { familyOf, type Family } from './place';
import { styled } from './ruling';
import { CELL, ROW } from './tables';

type Things = Page['things'];
type Colors = Pick<Look, 'fill' | 'gradient' | 'body' | 'stroke'> &
  Pick<TextLook, 'color' | 'back'>;
const KEYS = {
  fill: 'fillColor',
  gradient: 'gradientColor',
  body: 'swimlaneFillColor',
  stroke: 'strokeColor',
  color: 'fontColor',
  back: 'labelBackgroundColor',
} as const satisfies Record<keyof Colors, string>;
const NAMES = ['fill', 'gradient', 'body', 'stroke', 'color', 'back'] as const;
const OWN: ReadonlyMap<string, keyof Colors> = new Map(NAMES.map((name) => [KEYS[name], name]));
const WORDS: ReadonlySet<string> = new Set(['inherit', 'swimlane', ...OWN.keys()]);

const colorsOf = ({ look, textLook }: Shape | Line): Colors => ({
  fill: look.fill,
  gradient: look.gradient,
  body: look.body,
  stroke: look.stroke,
  color: textLook.color,
  back: textLook.back,
});
const isWord = (color: string | undefined): color is string =>
  color !== undefined && WORDS.has(color);
/** Runs for all things of a page at each step of a drag. */
const borrows = ({ look, textLook }: Shape | Line): boolean =>
  isWord(look.fill) ||
  isWord(look.stroke) ||
  isWord(look.gradient) ||
  isWord(look.body) ||
  isWord(textLook.color) ||
  isWord(textLook.back);

/** The color that the word stands for. One that leads round in a circle is none. */
function meantBy(
  family: Family,
  thing: Shape | Line,
  name: keyof Colors,
  seen: ReadonlySet<string> = new Set(),
): string | undefined {
  const color = colorsOf(thing)[name];
  const step = `${name} ${thing.id}`;
  if (!isWord(color)) return color;
  if (seen.has(step)) return undefined;
  const next = new Set([...seen, step]);
  const own = OWN.get(color);
  if (own !== undefined) return meantBy(family, thing, own, next);
  const outer = outerOf(family, thing, color === 'swimlane');
  return outer === undefined ? undefined : meantBy(family, outer, name, next);
}
function outerOf(family: Family, thing: Thing, isLane: boolean): Shape | undefined {
  const outer = family.byId.get(thing.parent ?? '');
  if (outer?.kind !== 'shape') return undefined;
  return !isLane || outer.shape === 'swimlane' ? outer : outerOf(family, outer, isLane);
}

/** The lines in a table are found for all of its cells at once: see `tableEdges.ts`. */
const isInTable = ({ shape }: Shape): boolean => shape === CELL || shape === ROW;

/** The same one while its colors are, or it would be drawn anew all the time. */
const made = new WeakMap<Thing, { key: string; thing: Thing }>();
/** The things with the colors that their words stand for. */
export function withBorrowed(things: Things): Things {
  if (!things.some((thing) => thing.kind !== 'layer' && borrows(thing))) return things;
  const family = familyOf(things);
  return things.map((thing) => {
    if (thing.kind === 'layer' || !borrows(thing)) return thing;
    const colors = colorsOf(thing);
    const style = NAMES.filter(
      (name) =>
        isWord(colors[name]) && !(name === 'stroke' && thing.kind === 'shape' && isInTable(thing)),
    ).map((name) => [KEYS[name], meantBy(family, thing, name) ?? 'none'] as const);
    const key = JSON.stringify(style);
    const before = made.get(thing);
    if (before?.key === key) return before.thing;
    const next = styled(thing, style);
    made.set(thing, { key, thing: next });
    return next;
  });
}
