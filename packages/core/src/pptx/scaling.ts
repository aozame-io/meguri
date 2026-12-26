/** A slide made smaller or larger, as it is written: for a page that is not as large as the slides of the file. */
import type { XmlElement } from '../file/xml';

/** The attributes that are lengths, by the element that has them. */
const LENGTHS: Readonly<Record<string, readonly string[]>> = {
  'a:off': ['x', 'y'],
  'a:chOff': ['x', 'y'],
  'a:ext': ['cx', 'cy'],
  'a:chExt': ['cx', 'cy'],
  'a:pt': ['x', 'y'],
  'a:path': ['w', 'h'],
  'a:ln': ['w'],
  'a:lnL': ['w'],
  'a:lnR': ['w'],
  'a:lnT': ['w'],
  'a:lnB': ['w'],
  'a:rPr': ['sz', 'spc'],
  'a:endParaRPr': ['sz', 'spc'],
  'a:pPr': ['marL', 'indent'],
  'a:spcPts': ['val'],
  'a:bodyPr': ['lIns', 'tIns', 'rIns', 'bIns'],
  'a:tcPr': ['marL', 'marR', 'marT', 'marB'],
  'a:gridCol': ['w'],
  'a:tr': ['h'],
  'a:outerShdw': ['blurRad', 'dist'],
};
/** The format has no letters below one point. */
const SMALLEST = 100;
/** `by` how much, and how far it then goes to the right and down. */
export type Fitting = { readonly by: number; readonly x: number; readonly y: number };

export function scaled(of: XmlElement, how: Fitting): XmlElement {
  const { by } = how;
  const isCorner = of.name === 'a:off' || of.name === 'a:chOff';
  const changed = (LENGTHS[of.name] ?? []).flatMap((name): [string, string][] => {
    const value = of.attrs[name];
    if (value === undefined) return [];
    const long = Math.round(Number(value) * by);
    const shift = isCorner ? (name === 'x' ? how.x : how.y) : 0;
    return [[name, String((name === 'sz' ? Math.max(SMALLEST, long) : long) + shift)]];
  });
  return {
    ...of,
    attrs: changed.length === 0 ? of.attrs : { ...of.attrs, ...Object.fromEntries(changed) },
    children: of.children.map((child) => (typeof child === 'string' ? child : scaled(child, how))),
  };
}
