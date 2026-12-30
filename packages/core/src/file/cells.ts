/** A page that is a table, in a file. In a `.drawio` file it is a word of our own on the outermost cell. */
import type { Cells } from '../cells/cells';
import { LooksOf } from '../cells/look';
import { MOST } from '../outside';
import { tooLarge } from './error';
import { extraIn, withExtraIn } from './extras';
import { by, flag, list, number, partsOf, record, string, wrong, type Read } from './values';
import type { XmlElement } from './xml';

const CELLS = 'meguriCells';
const WIDEST = 2000;

const texts = list(string);
const looks = by(LooksOf, 'parts such as { "cells": "B2:B9", "number": "%" }');
/** The rows, and what else is not as usual. */
export const readCells: Read<Cells> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const rows = need('rows', list(texts));
  const count = rows.reduce((sum, { length }) => sum + length, 0);
  if (rows.length > MOST.rows || count > MOST.cells) throw tooLarge(`${at} has too many cells`);
  if (rows.some(({ length }) => length > MOST.columns)) throw tooLarge(`${at} is too wide`);
  const widths = get<Record<string, number> | undefined>('widths', record(number), undefined);
  if (
    Object.entries(widths ?? {}).some(
      ([name, one]) => !/^\d+$/u.test(name) || one < 1 || one > WIDEST,
    )
  )
    throw wrong(`${at}.widths`, 'widths by the number of the column');
  const given = get('looks', looks, undefined);
  return {
    rows,
    ...(get('headless', flag, false) ? { headless: true } : {}),
    ...(widths === undefined ? {} : { widths }),
    ...(given === undefined ? {} : { looks: given }),
  };
};
/** With a line for each row, so that Git shows what changed. */
export function cellsText({ rows, headless, widths, looks: seen }: Cells, indent: string): string {
  const inside = rows.map((row) => `${indent}    ${JSON.stringify(row)}`);
  const parts = (seen ?? []).map((part) => `${indent}    ${JSON.stringify(part)}`);
  return [
    '{',
    ...(headless === true ? [`${indent}  "headless": true,`] : []),
    ...(widths === undefined ? [] : [`${indent}  "widths": ${JSON.stringify(widths)},`]),
    ...(parts.length === 0 ? [] : [`${indent}  "looks": [\n${parts.join(',\n')}\n${indent}  ],`]),
    inside.length === 0
      ? `${indent}  "rows": []`
      : `${indent}  "rows": [\n${inside.join(',\n')}\n${indent}  ]`,
    `${indent}}`,
  ].join('\n');
}
export const cellsIn = (around: XmlElement | undefined): Cells | undefined =>
  extraIn(around, CELLS, readCells);
export const withCellsIn = (element: XmlElement, cells: Cells | undefined): XmlElement =>
  withExtraIn(element, CELLS, [element.name === 'mxCell' ? undefined : cellsIn(element), cells]);
