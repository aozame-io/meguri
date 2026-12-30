/** The text of a cell, and the room that it leaves at its sides. */
import type { Size } from '../canvas/view';
import { lineLooks, withLineLooks, type LineLook } from '../lists';
import { TEXT_LOOK, type RichText } from '../model';
import { joined } from '../runs';
import { numberOf, type Find } from './find';
import { readHtml } from './html';
import { broken } from './labels';
import type { XmlElement } from './xml';

type Sides = { readonly left: number; readonly right: number };
export type CellText = { readonly text: RichText; readonly sides?: Sides };

export const sizeIn = (geometry: XmlElement | undefined): Size => ({
  width: Math.max(0, numberOf(geometry?.attrs['width'], 0)),
  height: Math.max(0, numberOf(geometry?.attrs['height'], 0)),
});

/** A table as large as its shape, of one column. What it looks like otherwise is for tables with more of them. */
const FILLING =
  /^\s*<table\b(?<attrs>[^>]*)>(?:<tbody>)?(?<rows>(?:<tr[^>]*><td\b[^>]*>(?:(?!<\/?(?:td|tr|table)\b)[\s\S])*<\/td><\/tr>)+)(?:<\/tbody>)?<\/table>\s*$/iu;
const ROW = /<td\b(?<attrs>[^>]*)>(?<inside>(?:(?!<\/td>)[\s\S])*)<\/td>/giu;
const partIn = (attrs: string | undefined, side: 'width' | 'height'): number | undefined => {
  const found = new RegExp(`\\b${side}\\s*[=:]\\s*"?(?<part>[\\d.]+)%`, 'iu').exec(attrs ?? '');
  const part = Number(found?.groups?.['part'] ?? Number.NaN);
  return Number.isNaN(part) ? undefined : Math.min(1, part / 100);
};
const paddingIn = (attrs: string | undefined): number =>
  Math.min(
    100,
    Number(/\bcellpadding\s*=\s*"?(?<by>\d+)/iu.exec(attrs ?? '')?.groups?.['by'] ?? 1),
  );
const placeIn = (attrs: string): number =>
  /\bv(?:ertical-)?align\s*[=:]\s*"?top/iu.test(attrs)
    ? 0
    : /\bv(?:ertical-)?align\s*[=:]\s*"?bottom/iu.test(attrs)
      ? 1
      : 0.5;

const BREAK: RichText = [{ text: '\n' }];
/** How high each row is: those that ask for a part of the height share what the ones without a share leave. */
function heightsOf(rows: readonly { least: number; part: number }[], height: number): number[] {
  const parts = rows.reduce((sum, { part }) => sum + part, 0);
  const free = rows.reduce((sum, { least, part }) => sum - (part === 0 ? least : 0), height);
  const wished = rows.map(({ least, part }) =>
    part === 0 ? least : Math.max(least, (free * part) / Math.max(1, parts)),
  );
  const over = wished.reduce((sum, one) => sum + one, 0) - height;
  const spare = wished.reduce((sum, one, i) => sum + one - (rows[i]?.least ?? 0), 0);
  // Where rows need more than their part, the others give it
  const kept = over <= 0 || spare <= 0 ? 1 : Math.max(0, 1 - over / spare);
  return wished.map((one, i) => {
    const least = rows[i]?.least ?? 0;
    return least + (one - least) * kept;
  });
}

/** The rows of such a table as lines, with as much room between them as makes the rows as high as they ask to be. */
function filling(html: string, size: number, box: Size): CellText | undefined {
  const { attrs, rows = '' } = FILLING.exec(html)?.groups ?? {};
  if (
    partIn(attrs, 'height') !== 1 ||
    /\b(?:bgcolor|background|border[^=]*:|border="?[1-9])/iu.test(html)
  )
    return undefined;
  const padding = paddingIn(attrs);
  const read = [...rows.matchAll(ROW)].map(({ groups = {} }) => {
    const text = readHtml(`<div${groups['attrs'] ?? ''}>${groups['inside'] ?? ''}</div>`, size);
    const looks = lineLooks(text);
    const room = looks.reduce((sum, { above = 0 }) => sum + above, looks.at(-1)?.below ?? 0);
    return {
      text,
      looks,
      place: placeIn(groups['attrs'] ?? ''),
      part: partIn(groups['attrs'], 'height'),
      least: looks.length * size * TEXT_LOOK.lineHeight + room + 2 * padding,
    };
  });
  const asked = read.flatMap(({ least, part }) => (part === undefined ? [] : [{ least, part }]));
  if (asked.length < read.length) return undefined;
  const heights = heightsOf(asked, box.height);
  /** Below the row before. */
  let owed = 0;
  const looks = read.flatMap((row, i) => {
    const spare = (heights[i] ?? row.least) - row.least;
    const top = owed + padding + spare * row.place;
    owed = padding + spare * (1 - row.place) + (row.looks.at(-1)?.below ?? 0);
    return row.looks.map(({ list, depth, above: own = 0 }, k): LineLook => {
      const above = Math.round((own + (k === 0 ? top : 0)) * 100) / 100;
      return { list, depth, above };
    });
  });
  const lines = read.flatMap(({ text }) => [BREAK, text].flat()).slice(1);
  const wide = partIn(attrs, 'width') ?? 1;
  const last = { ...looks.at(-1), below: Math.round(owed * 100) / 100 };
  return {
    text: withLineLooks(joined(lines), [...looks.slice(0, -1), last]),
    sides: { left: padding, right: padding + box.width * (1 - wide) },
  };
}

export function textIn(value: string, find: Find, box: Size): CellText {
  if (find('html') !== '1') return { text: value === '' ? [] : [{ text: value }] };
  const [html, size] = [broken(value), numberOf(find('fontSize'), TEXT_LOOK.size)];
  const filled = find('overflow') === 'fill' ? filling(html, size, box) : undefined;
  return filled ?? { text: readHtml(html, size) };
}
