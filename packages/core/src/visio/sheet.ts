/**
 * The cells of a shape. What a shape does not say itself it has from the master that it is a copy of, and what that does not
 * say from the styles of the two.
 */
import { numberOf } from '../file/find';
import { elementsOf, type XmlElement } from '../file/xml';

type Cells = ReadonlyMap<string, string>;
type Row = { readonly type: string | undefined; readonly isGone: boolean; readonly cells: Cells };
type Section = {
  readonly name: string;
  readonly at: string;
  readonly isGone: boolean;
  readonly cells: Cells;
  readonly rows: ReadonlyMap<string, Row>;
};
/** What stands in one element. */
type Leaf = { readonly cells: Cells; readonly sections: readonly Section[] };

/** In a cell of the theme: what it is made from knows it. */
const ASK_OTHERS = '65534';
const cellsIn = (element: XmlElement): Cells =>
  new Map(
    elementsOf(element, 'Cell').flatMap(({ attrs }): [string, string][] =>
      attrs['N'] === undefined || attrs['V'] === undefined || attrs['V'] === ASK_OTHERS
        ? []
        : [[attrs['N'], attrs['V']]],
    ),
  );
const rowIn = (element: XmlElement): Row => ({
  type: element.attrs['T'],
  isGone: element.attrs['Del'] === '1',
  cells: cellsIn(element),
});
const sectionIn = (element: XmlElement): Section => ({
  name: element.attrs['N'] ?? '',
  at: element.attrs['IX'] ?? '0',
  isGone: element.attrs['Del'] === '1',
  cells: cellsIn(element),
  rows: new Map(
    elementsOf(element, 'Row').map((row) => [row.attrs['N'] ?? row.attrs['IX'] ?? '', rowIn(row)]),
  ),
});

const leaves = new WeakMap<XmlElement, Leaf>();
/** A master is asked for by each of its copies, so what is in it is kept. */
function leafOf(element: XmlElement): Leaf {
  const known = leaves.get(element);
  if (known !== undefined) return known;
  const leaf = {
    cells: cellsIn(element),
    sections: elementsOf(element, 'Section').map(sectionIn),
  };
  leaves.set(element, leaf);
  return leaf;
}

/** Asks for cells by their names. */
type Group = {
  readonly text: (name: string) => string | undefined;
  readonly number: (name: string, standard?: number) => number;
};
export type Rows = Group & { readonly type: string; readonly name: string };
type Part = Group & { readonly rows: readonly Rows[] };
export type Sheet = Group & {
  /** Whether the shape or its master says it, and not only a style. */
  readonly says: (name: string) => boolean;
  readonly sections: (name: string) => readonly Part[];
};

function groupOf(all: readonly Cells[]): Group {
  const text = (name: string): string | undefined =>
    all.map((cells) => cells.get(name)).find((value) => value !== undefined);
  return { text, number: (name, standard = 0) => numberOf(text(name), standard) };
}

/** Sections of one name and place, from the shape outwards, as one. */
function partOf(sections: readonly Section[]): Part {
  const known = new Set<string>();
  sections.toReversed().forEach(({ rows }) => {
    rows.keys().forEach((name) => {
      known.add(name);
    });
  });
  const names = [...known];
  if (names.every((name) => /^\d+$/u.test(name))) names.sort((a, b) => Number(a) - Number(b));
  const rows: Rows[] = [];
  names.forEach((name) => {
    const found = sections.flatMap((section) => section.rows.get(name) ?? []);
    if (found[0]?.isGone === true) return;
    const type = found.find((row) => row.type !== undefined)?.type ?? '';
    // A row that became another one has nothing from what it was
    const same = found.filter((row) => row.type === undefined || row.type === type);
    rows.push({ ...groupOf(same.map(({ cells }) => cells)), type, name });
  });
  return { ...groupOf(sections.map(({ cells }) => cells)), rows };
}

/** `own` are the shape and its master, and `styles` what they are styled by. */
export function sheetOf(own: readonly XmlElement[], styles: readonly XmlElement[]): Sheet {
  const all = [...own, ...styles].map(leafOf);
  const near = groupOf(own.map((element) => leafOf(element).cells));
  return {
    ...groupOf(all.map(({ cells }) => cells)),
    says: (name) => near.text(name) !== undefined,
    sections(name) {
      const found = all.flatMap(({ sections }) => sections.filter((one) => one.name === name));
      const places = [...new Set(found.map(({ at }) => at))].toSorted(
        (a, b) => Number(a) - Number(b),
      );
      return places.flatMap((at) => {
        const same = found.filter((one) => one.at === at);
        return same[0]?.isGone === true ? [] : [partOf(same)];
      });
    },
  };
}

const KINDS = ['LineStyle', 'FillStyle', 'TextStyle'] as const;
/** What each kind of style sets, so that the style of the text says nothing of the line. */
const IS_OF: Readonly<Record<(typeof KINDS)[number], RegExp>> = {
  LineStyle:
    /^(?:Line|Rounding|BeginArrow|EndArrow|CompoundType|QuickStyle(?:Line|Effects|Type|Var))/u,
  FillStyle: /^(?:Fill|Shdw|ShapeShdw|QuickStyle(?:Fill|Shadow))/u,
  TextStyle: /^(?:Left|Right|Top|Bottom|Vertical|Text|Character|Paragraph|QuickStyleFont)/u,
};
const picked = (style: XmlElement, pattern: RegExp): XmlElement => ({
  ...style,
  children: elementsOf(style).filter(({ attrs }) => pattern.test(attrs['N'] ?? '')),
});

/** What the page says for all its shapes: which colors and ways of the theme are meant. */
export const themedIn = (page: XmlElement): XmlElement =>
  picked(page, /^(?:Variation|ColorScheme)/u);

/** Finds the styles for what is styled by them: first the nearest, and last those that all are made from. */
export function stylesIn(
  document: XmlElement | undefined,
): (own: readonly XmlElement[]) => XmlElement[] {
  const sheets = new Map(
    (document === undefined ? [] : elementsOf(document, 'StyleSheets'))
      .flatMap((list) => elementsOf(list, 'StyleSheet'))
      .map((style) => [style.attrs['ID'] ?? '', style]),
  );
  const parts = new Map<string, XmlElement>();
  return (own) =>
    KINDS.flatMap((kind) => {
      const found: XmlElement[] = [];
      const seen = new Set<string>();
      let name = own.find(({ attrs }) => attrs[kind] !== undefined)?.attrs[kind];
      // oxlint-disable-next-line no-restricted-syntax -- goes from style to style until there is none
      while (name !== undefined && !seen.has(name)) {
        seen.add(name);
        const style = sheets.get(name);
        if (style === undefined) break;
        const key = `${kind} ${name}`;
        const part = parts.get(key) ?? picked(style, IS_OF[kind]);
        parts.set(key, part);
        found.push(part);
        name = style.attrs[kind];
      }
      return found;
    });
}
