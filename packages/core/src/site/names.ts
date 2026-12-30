/** Names in the code of a page: for its elements, its files and the values of its styles. */
import { plain, type Shape } from '../model';

const LONGEST = 24;
/** What CSS, HTML and an address take without any signs around it. Letters of all languages are such. */
export const slugOf = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
/** Forms that people know by another name. */
const FORMS: Readonly<Record<string, string>> = { rectangle: 'box', partialRectangle: 'cell' };

/** What a shape is called: by its name, by the component that it is, by a short text, or by its form. */
export function nameOfShape({ name, component, text, shape }: Shape): string {
  const said = slugOf(plain(text));
  const names = [slugOf(name ?? ''), slugOf(component?.name ?? '')];
  const own = names.find((one) => one !== '')?.slice(0, LONGEST * 2);
  if (own !== undefined) return own;
  if (said !== '') return said.length > LONGEST ? 'text' : said;
  return FORMS[shape] ?? (/^[a-z][\w ]*$/iu.test(shape) ? slugOf(shape) : 'shape');
}

/** Gives each its own name: a number comes after one that is taken. None begins with a number. */
export function naming(): (wanted: string, prefix?: string) => string {
  const taken = new Set<string>();
  return (wanted, prefix = 'item') => {
    const base = wanted === '' ? prefix : /^\p{N}/u.test(wanted) ? `${prefix}-${wanted}` : wanted;
    let [found, count] = [base, 1];
    // oxlint-disable-next-line no-restricted-syntax -- counts up to the first free name
    while (taken.has(found)) {
      count += 1;
      found = `${base}-${String(count)}`;
    }
    taken.add(found);
    return found;
  };
}
