/** The lists of numbers and colors that a style has for a form, as numbers of their own and back. */
import type { Params } from '../shapes/form';
import { ICON_GRID, LISTS, listIn, PIE } from '../shapes/pieForm';
import { colorOf } from './color';
import type { Find } from './find';

const MANY = 100;
const split = (value: string | undefined): string[] =>
  value === undefined ? [] : value.split(',').slice(0, MANY);
const hex = (value: number): string => `#${value.toString(16).padStart(6, '0')}`;
const NAMES = ['parts', 'partColors', 'gridSize'] as const;
const colorNumber = (text: string): number =>
  Number.parseInt(colorOf(text)?.slice(1, 7) ?? '0', 16) || 0;
const sizeNumber = (text: string): number => Math.max(0, Math.min(1e6, Number(text) || 0));

export const listsOf = (find: Find, shape: string): [string, number][] =>
  shape === PIE || shape === ICON_GRID
    ? NAMES.flatMap((name) =>
        split(find(name)).map((text, i): [string, number] => [
          `${LISTS[name]}${String(i)}`,
          name === 'partColors' ? colorNumber(text) : sizeNumber(text),
        ]),
      )
    : [];
const isListed = (name: string): boolean => /^(?:part|partColor|grid)\d+$/u.test(name);
/** The numbers without those of lists, and the lists as the files have them. */
export const unlisted = (params: Params): [string, number][] =>
  Object.entries(params).filter(([name]) => !isListed(name));
export const listsIn = (params: Params): Record<string, string> =>
  Object.fromEntries(
    NAMES.map((name): [string, string] => {
      const all = listIn(params, name);
      return [name, all.map((one) => (name === 'partColors' ? hex(one) : String(one))).join(',')];
    }).filter(([, value]) => value !== ''),
  );
