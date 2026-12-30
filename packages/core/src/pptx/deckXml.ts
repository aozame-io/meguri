/** Finding one's way in the files of a PowerPoint file, and reading their lengths and numbers. */
import { elementsOf, textIn, type XmlElement } from '../file/xml';
import { MOST } from '../outside';

const localName = ({ name }: XmlElement): string => name.slice(name.indexOf(':') + 1);

/**
 * The same element with names that have nothing before a colon, as every program may choose what stands there. Where the file
 * offers something in two ways, that for older programs is taken.
 */
export function bare(element: XmlElement): XmlElement {
  const children = elementsOf(element).flatMap((child): readonly XmlElement[] => {
    const one = bare(child);
    if (one.name !== 'AlternateContent') return [one];
    const ways = elementsOf(one).toReversed();
    return ways.map((way) => elementsOf(way)).find((inside) => inside.length > 0) ?? [];
  });
  const texts = children.length === 0 ? element.children : children;
  return { name: localName(element), attrs: element.attrs, children: texts };
}

/** What is written in an element; nothing where there is none. */
export const saying = (element: XmlElement | undefined): string =>
  element === undefined ? '' : textIn(element);
/** The element that one comes to by these names, from one to the next. */
export const into = (
  element: XmlElement | undefined,
  ...names: readonly string[]
): XmlElement | undefined =>
  names.reduce<XmlElement | undefined>(
    (at, name) => at && elementsOf(at).find((child) => child.name === name),
    element,
  );
/** All in an element, or all of a name in it. */
export const allIn = (element: XmlElement | undefined, name?: string): XmlElement[] =>
  element === undefined ? [] : elementsOf(element, name);
/** All of that name, however deep. */
export function deepIn(element: XmlElement | undefined, name: string): XmlElement[] {
  const found: XmlElement[] = [];
  const look = (at: XmlElement): void => {
    if (at.name === name) found.push(at);
    elementsOf(at).forEach(look);
  };
  allIn(element).forEach(look);
  return found;
}

/** As near as anybody sees: lengths of other programs are seldom whole here. */
const near = (value: number | undefined): number | undefined =>
  value === undefined ? undefined : tidy(value);
/** A number with three places behind the point, and never the 0 below 0. */
export const tidy = (value: number): number => Math.round(value * 1000) / 1000 + 0;
const sound = (value: number): number | undefined =>
  Number.isFinite(value) && Math.abs(value) <= MOST.far ? value : undefined;
const read = (value: string | undefined): number =>
  value === undefined || value.trim() === '' ? Number.NaN : Number(value);

const [EMU, POINT] = [9525, 96 / 72];
/** The newer form of the format can say lengths with their unit. */
const UNITS: Readonly<Record<string, number>> = {
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
  pt: POINT,
  pc: 16,
  pi: 16,
};
/** A length in the pixels of a drawing. */
export function pixels(value: string | undefined): number | undefined {
  const { number, unit = '' } =
    /^(?<number>-?[\d.]+)(?<unit>mm|cm|in|pt|pc|pi)$/u.exec(value?.trim() ?? '')?.groups ?? {};
  const long = number === undefined ? read(value) / EMU : Number(number) * (UNITS[unit] ?? 1);
  return near(sound(long));
}
/** Hundredths of a point, for letters. */
export const fromPoints = (value: string | undefined): number | undefined =>
  near(sound((read(value) / 100) * POINT));
/** How large letters are. The format has room for 1 to 4,000 points; letters without a size could not be laid. */
export const letterSize = (value: string | undefined): number | undefined => {
  const size = fromPoints(value);
  return size === undefined ? undefined : near(Math.min(4000 * POINT, Math.max(POINT, size)));
};
/** Parts of a whole, which are counted to 100,000 or written with a percent sign. */
export const partFrom = (value: string | undefined): number | undefined =>
  value?.endsWith('%') === true
    ? sound(read(value.slice(0, -1)) / 100)
    : sound(read(value) / 100_000);
/** An angle in degrees. */
export const degreesFrom = (value: string | undefined): number | undefined =>
  sound(read(value) / 60_000);
export const isOn = (value: string | undefined): boolean => value === '1' || value === 'true';
