/** Reads the values of a style: what is missing or makes no sense is as usual. */
import { MOST } from '../outside';

export type Find = (key: string) => string | undefined;

export function numberOf(value: string | undefined, standard: number): number {
  const number = value === undefined || value.trim() === '' ? Number.NaN : Number(value);
  return Number.isFinite(number) && Math.abs(number) <= MOST.far ? number : standard;
}
export const flag = (value: string | undefined, standard = false): boolean =>
  value === undefined ? standard : value === '1' || value === 'true';

export const oneOf = <T extends string>(
  value: string | undefined,
  all: readonly T[],
  standard: T,
): T => all.find((one) => one === value) ?? standard;
/** A text of any kind as a value of a style, which has signs of its own. */
export const said = (id: string | undefined): string | undefined =>
  id === undefined ? undefined : encodeURIComponent(id);
/** The way back. Nothing where it is none. */
export function heard(text: string | undefined): string | undefined {
  try {
    return text === undefined ? undefined : decodeURIComponent(text);
  } catch {
    return undefined;
  }
}
/** Where a text stands in its shape. One that fills it begins at the top. */
export const standsAt = (find: Find) =>
  find('overflow') === 'fill'
    ? 'top'
    : oneOf(find('verticalAlign'), ['top', 'middle', 'bottom'], 'middle');
