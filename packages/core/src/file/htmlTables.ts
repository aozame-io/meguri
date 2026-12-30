/** The rows of a table in HTML, as lines of a text whose cells are apart by tabs. */
import type { LineLook } from '../lists';
import type { RichText, Run } from '../model';
import { CELL_BREAK, joined, sliced, spliced } from '../runs';
import { colorOf } from './color';

export const CELLS: ReadonlySet<string> = new Set(['td', 'th']);
/** What browsers draw for a border of which only the width is said. */
const GRAY = '#808080';

/** A cell that reaches down: for how many more rows, whether it is one with that before it, and what is behind it. */
export type Held = { left: number; merged: boolean; cellBack: Run['cellBack'] };

/** A cell can be as wide as several: no table in a text has more columns than that. */
const MOST_COLUMNS = 50;
export const spanOf = (value: string | undefined): number =>
  Math.min(MOST_COLUMNS, Math.max(1, Math.trunc(Number(value ?? 1)) || 1));

const LAST_BREAK = new RegExp(`${CELL_BREAK}(?=\\t|$)`, 'gu');

/** The attributes of a table that say how its lines look. */
type LineAttrs = { border: string | undefined; color: string | undefined };
/** The color of the lines around a cell, by the attributes and by the style. */
export function cellLineOf({ border, color }: LineAttrs, css: string): string | undefined {
  const said = [...css.matchAll(/(?:^|;)\s*border(?:-color)?\s*:\s*(?<value>[^;]+)/giu)]
    .map((one) => one.groups?.['value']?.trim() ?? '')
    .join(' ');
  if (said === '') return Number(border) > 0 ? (colorOf(color) ?? GRAY) : undefined;
  if (/\b(?:none|hidden)\b|(?:^|\s)0(?:px)?(?=\s|$)/iu.test(said)) return undefined;
  const own = said
    .match(/#[\da-f]{3,8}\b|rgba?\([^)]*\)|[a-z]+/giu)
    ?.filter((word) => !/^(?:px|pt|em|solid|dashed|dotted|double|thin|medium|thick)$/iu.test(word))
    .map((word) => colorOf(word))
    .find((found) => found !== undefined);
  return own ?? (/solid|dashed|dotted|double/iu.test(said) ? '#000000' : undefined);
}

const isPlain = ({ cell, cellBack }: Run): boolean => cell === undefined && cellBack === undefined;

/**
 * Line breaks in cells end no row, but a cell that is alone in its row is no cell: its lines are lines of the text. A
 * line is in a list by itself, and a row by its first line.
 */
export function asRows(
  text: RichText,
  looks: readonly LineLook[],
): { text: RichText; looks: readonly LineLook[] } {
  const plain = text.map((run) => run.text).join('');
  if (!plain.includes(CELL_BREAK) && text.every(isPlain)) return { text, looks };
  let [at, line] = [0, 0];
  const rows = plain.split('\n').map((row) => {
    const from = at;
    const first = line;
    at += row.length + 1;
    line += row.split(CELL_BREAK).length;
    const own = sliced(text, from, at);
    if (row.includes('\t')) {
      // A break at the end of a cell holds an empty line open, and is not seen
      const unseen = [...row.matchAll(LAST_BREAK)].map(({ index }) => index);
      const seen = unseen.reduceRight<RichText>((now, i) => spliced(now, [i, i + 1], ''), own);
      const cell = own.find((run) => run.cell !== undefined)?.cell;
      const lined = cell === undefined ? seen : seen.flatMap((run) => [{ ...run, cell }]);
      return { text: lined, looks: looks.slice(first, first + 1) };
    }
    return {
      text: own.flatMap(({ cellBack, back = cellBack, ...run }) => [
        {
          ...run,
          cell: undefined,
          upward: undefined,
          back,
          text: run.text.replaceAll(CELL_BREAK, '\n'),
        },
      ]),
      looks: looks.slice(first, line),
    };
  });
  return {
    text: joined(rows.flatMap((row) => row.text)),
    looks: rows.flatMap((row) => row.looks),
  };
}
