/** The label with a number on a thing, as the style of a cell has it. */
import { flag, type Find } from './find';

const [HAS, OWN] = ['enumerate', 'enumerateValue'];

export const labelNumberOf = (find: Find): { readonly number?: string } =>
  flag(find(HAS)) ? { number: find(OWN) ?? '' } : {};
/** In a style a `;` ends the value. */
export const numberIn = (number: string | undefined): Record<string, string | undefined> => ({
  [HAS]: number === undefined ? undefined : '1',
  [OWN]: number === undefined || number === '' ? undefined : number.replaceAll(';', ','),
});
