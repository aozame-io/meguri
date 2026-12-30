/** Several things at once: choosing all that are alike, writing on all of them, and naming them in a row. */
import { plain, richOf, type Line, type Shape, type Thing } from '../model';
import { worded } from '../runs';
import { isLocked, isShown } from '../shapes/place';
import { CELL, ROW } from '../shapes/tables';
import type { Editor } from './editor';
import { patched } from './edits';
import { matchingCommands } from './matching';

type Drawn = Shape | Line;
/** What things can have in common to be chosen together. */
export const ALIKE = ['look', 'fill', 'stroke', 'letters', 'form'] as const;
export type Alike = (typeof ALIKE)[number];

const isRecord = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** The same text for the same values, in whatever order they were set. */
const said = (value: unknown): string =>
  JSON.stringify(value, (_, one: unknown) =>
    isRecord(one)
      ? Object.fromEntries(Object.entries(one).toSorted(([a], [b]) => (a < b ? -1 : 1)))
      : one,
  );

function formOf(thing: Drawn): unknown {
  if (thing.kind === 'shape') return thing.shape;
  const { route, curved, start, end, body } = thing;
  return { route, curved, start, end, body };
}
const PARTS: Readonly<Record<Alike, (thing: Drawn) => unknown>> = {
  look: ({ look, textLook }) => [look, textLook],
  // Where it would run to says nothing without a second color
  fill: ({ look: { fill, gradient, gradientTo, paints } }) => [
    fill,
    gradient,
    gradient === undefined ? undefined : gradientTo,
    paints,
  ],
  stroke: ({ look: { stroke, strokeWidth, dash, dashStays, border } }) => [
    stroke,
    strokeWidth,
    dash,
    dashStays,
    border,
  ],
  letters: ({
    textLook: { size, family, color, bold, italic, underline, strike, weight, ...rest },
  }) => [
    size,
    family,
    color,
    bold,
    italic,
    underline,
    strike,
    weight,
    rest.letterForms,
    rest.axes,
    underline ? rest.underlineAs : undefined,
  ],
  form: formOf,
};
/** The parts of a table are only alike each other. */
const kindOf = (thing: Drawn): string =>
  thing.kind === 'shape' && (thing.shape === CELL || thing.shape === ROW)
    ? thing.shape
    : thing.kind;
const isDrawn = (thing: Thing): thing is Drawn => thing.kind !== 'layer';
const hasText = (thing: Thing): thing is Drawn =>
  isDrawn(thing) && (thing.kind === 'line' || thing.shape !== 'group');

/** Whether it lies in nothing but a layer. */
const isOnPage = (parent: string | undefined, layers: ReadonlySet<string>): boolean =>
  parent === undefined || layers.has(parent);

const nameNow = (thing: Drawn): string =>
  (thing.kind === 'shape' ? thing.component?.name : undefined) ??
  thing.name ??
  plain(thing.text).split('\n')[0]?.trim() ??
  '';
/** `#` is the number of the thing, `##` the same with a zero before it, and `*` the name it has now. */
export const nameFrom = (pattern: string, now: string, number: number): string =>
  pattern
    .replaceAll(/#+|\*/gu, (sign) =>
      sign === '*' ? now : String(number).padStart(sign.length, '0'),
    )
    .trim();

export function severalCommands(editor: Editor) {
  const texts = (): Drawn[] => editor.chosen().filter(hasText);
  return {
    ...matchingCommands(editor),
    /** Chooses all on the page that are like one of the chosen things in that. */
    selectAlike(by: Alike): void {
      const { family, order } = editor.scene();
      const keyOf = (thing: Drawn): string => `${kindOf(thing)} ${said(PARTS[by](thing))}`;
      const wanted = new Set(editor.chosen().filter(isDrawn).map(keyOf));
      const found = order.filter(
        (thing) =>
          isDrawn(thing) &&
          !isLocked(family, thing) &&
          isShown(family, thing) &&
          wanted.has(keyOf(thing)),
      );
      if (found.length > 0) editor.select(found.map(({ id }) => id));
    },
    /** Chooses what is not chosen now, of all that lies beside it: in the same frame, or on the page. */
    selectOthers(): void {
      const { family, order } = editor.scene();
      const chosen = new Set<string>(editor.selection());
      const homes = new Set(
        editor.chosen().flatMap((thing) => (isDrawn(thing) ? [thing.parent] : [])),
      );
      const layers = new Set(order.flatMap(({ kind, id }) => (kind === 'layer' ? [id] : [])));
      const isBeside = (parent: string | undefined): boolean =>
        [...homes].some(
          (home) => home === parent || (isOnPage(home, layers) && isOnPage(parent, layers)),
        );
      const others = order.filter(
        (thing) =>
          isDrawn(thing) &&
          !chosen.has(thing.id) &&
          (homes.size === 0 ? isOnPage(thing.parent, layers) : isBeside(thing.parent)) &&
          !isLocked(family, thing) &&
          isShown(family, thing),
      );
      editor.select(others.map(({ id }) => id));
    },
    /** What is written on all of the chosen things; nothing when they differ. */
    textOfAll(): string | undefined {
      const [first, ...others] = texts().map(({ text }) => plain(text));
      return others.every((text) => text === first) ? first : undefined;
    },
    writeAll(text: string): void {
      const ids = texts().map(({ id }) => id);
      editor.edit((page) => patched(page, ids, (thing) => worded(thing, richOf(text))), {
        group: `text of ${ids.join(' ')}`,
      });
    },
    /** Names the chosen things one after the other, in their order on the page. */
    hasNumbers: (): boolean => {
      const things = editor.chosen();
      return things.length > 0 && things.every(({ number }) => number !== undefined);
    },
    /** Puts a counted number on each that has none, or takes them away. */
    putNumbers(on: boolean): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          (thing.number !== undefined) === on ? thing : { ...thing, number: on ? '' : undefined },
        ),
      );
    },
    nameAll(pattern: string): void {
      const chosen = editor.chosen().filter(isDrawn);
      const names = new Map(
        chosen.map((thing, i) => [thing.id, nameFrom(pattern, nameNow(thing), i + 1)]),
      );
      editor.edit((page) =>
        patched(page, names.keys(), (thing) => {
          const name = names.get(thing.id) ?? '';
          if (name === '') return thing;
          return thing.kind === 'shape' && thing.component !== undefined
            ? { ...thing, component: { ...thing.component, name } }
            : { ...thing, name };
        }),
      );
    },
  };
}
