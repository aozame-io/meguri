/** The colors of what is chosen, with all that lies in it: each is changed at once wherever it is. */
import type { Color, ThingId } from '../brands';
import type { Line, Look, Page, Shape } from '../model';
import { stopsSeen, type Paint, type Stop } from '../paint';
import { familyOf, withInner } from '../shapes/place';
import { INHERIT } from '../shapes/tableEdges';
import type { Editor } from './editor';
import { patched } from './edits';
import { readableCommands } from './readable';

const LOOKS = ['fill', 'gradient', 'body', 'stroke'] as const;
const LETTERS = ['color', 'back'] as const;
/** One stop of one paint over the fill. */
type OfPaint = `paint ${number} ${number}`;
type Part = (typeof LOOKS)[number] | (typeof LETTERS)[number] | OfPaint | number;
type Drawn = Shape | Line;
/** One color on one thing. A number stands for a part of the text that has a color of its own. */
type Place = { readonly id: string; readonly part: Part; readonly color: string };
/** A color and how many times it is there. */
export type UsedColor = { readonly color: string; readonly count: number };

/** More would be no list to choose from, but a photograph. */
const MOST_COLORS = 24;
const MOST_THINGS = 2000;

/** Those that can be seen: a text color says nothing where there is no text. */
function placesOn({ id, look, textLook, text }: Drawn): Place[] {
  const hasPlain = text.some((run) => run.color === undefined && run.text !== '');
  const colors: [Part, string | undefined][] = [
    ['fill', look.fill],
    ['gradient', look.fill === undefined ? undefined : look.gradient],
    ...(look.paints ?? []).flatMap((paint, i) =>
      stopsSeen(paint).map(({ color }, j): [Part, string] => [`paint ${i} ${j}`, color]),
    ),
    ['body', look.body],
    ['stroke', look.strokeWidth > 0 && look.stroke !== INHERIT ? look.stroke : undefined],
    ['color', hasPlain ? textLook.color : undefined],
    ['back', text.length > 0 ? textLook.back : undefined],
    ...text.map((run, i): [Part, string | undefined] => [i, run.color]),
  ];
  return colors.flatMap(([part, color]) =>
    color === undefined ? [] : [{ id, part, color: color.toLowerCase() }],
  );
}
function placesIn(page: Page, ids: readonly ThingId[]): Place[] {
  const all = withInner(familyOf(page.things), ids);
  if (all.size > MOST_THINGS) return [];
  return page.things.flatMap((thing) =>
    all.has(thing.id) && thing.kind !== 'layer' && !thing.hidden ? placesOn(thing) : [],
  );
}

/** With another color where the parts say so. */
function paintsWith({ paints }: Look, parts: ReadonlySet<Part>, color: Color): Partial<Look> {
  if (paints === undefined) return {};
  const stopWith = (stop: Stop, name: Part): Stop => (parts.has(name) ? { ...stop, color } : stop);
  const paintWith = (paint: Paint, i: number): Paint => ({
    ...paint,
    stops: paint.stops.map((stop, j) => stopWith(stop, `paint ${i} ${j}`)),
  });
  return { paints: paints.map(paintWith) };
}
function painted(thing: Drawn, parts: ReadonlySet<Part>, color: Color): Drawn {
  const having = (names: readonly Part[]): Record<string, string> =>
    Object.fromEntries(names.filter((name) => parts.has(name)).map((name) => [name, color]));
  return {
    ...thing,
    look: { ...thing.look, ...having(LOOKS), ...paintsWith(thing.look, parts, color) },
    textLook: { ...thing.textLook, ...having(LETTERS) },
    text: thing.text.map((run, i) => (parts.has(i) ? { ...run, color } : run)),
  };
}

const keyOf = ({ id, part }: Place): string => `${id} ${String(part)}`;

export function colorCommands(editor: Editor) {
  /** Which places go together. A color that is pulled over another one on its way does not take that one along. */
  let groups: readonly ReadonlySet<string>[] = [];

  /** The places by their colors, in the groups that they had before as long as those still hold. */
  function grouped(): Place[][] {
    const places = placesIn(editor.page(), editor.selection());
    const byKey = new Map(places.map((place) => [keyOf(place), place]));
    const before = groups.map((keys) => [...keys].flatMap((key) => byKey.get(key) ?? []));
    const holds =
      groups.reduce((sum, keys) => sum + keys.size, 0) === places.length &&
      before.every(
        (one, i) =>
          one.length === groups[i]?.size && one.every(({ color }) => color === one[0]?.color),
      );
    if (holds) return before;
    const now = [...Map.groupBy(places, ({ color }) => color).values()];
    groups = now.map((one) => new Set(one.map(keyOf)));
    return now;
  }

  return {
    ...readableCommands(editor),
    /** The colors of what is chosen, in the order of the page. None for a single thing, whose look says them. */
    usedColors(): UsedColor[] {
      const all = grouped();
      const things = new Set(all.flat().map(({ id }) => id));
      if (things.size < 2 || all.length > MOST_COLORS) return [];
      return all.map((places) => ({ color: places[0]?.color ?? '', count: places.length }));
    },
    /** Puts another color in place of one of them, by its place in the list. */
    changeUsedColor(index: number, color: Color): void {
      const parts = Map.groupBy(grouped()[index] ?? [], ({ id }) => id);
      editor.edit(
        (page) =>
          patched(page, parts.keys(), (thing) =>
            thing.kind === 'layer'
              ? thing
              : painted(thing, new Set(parts.get(thing.id)?.map(({ part }) => part)), color),
          ),
        { group: `used color ${String(index)}` },
      );
    },
  };
}
