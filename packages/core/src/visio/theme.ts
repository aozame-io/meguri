/**
 * What `Themed` stands for in a cell. A theme has colors and, for each of them, a few ways to fill a shape and to draw its
 * line; a shape says by number which color and which way.
 */
import { numberOf } from '../file/find';
import { elementsOf, type XmlElement } from '../file/xml';
import { changed, mixed, rgbOf } from './colors';
import type { Sheet } from './sheet';

export type Theme = {
  /** Its number, by which a page or a shape asks for it. */
  readonly name: string | undefined;
  /** What fills a shape: one color, or the first and the last of several. */
  readonly fill: (sheet: Sheet) => { from: string; to: string | undefined } | undefined;
  readonly line: (sheet: Sheet, isLine: boolean) => ThemedLine;
  readonly font: (sheet: Sheet, isLine: boolean) => string | undefined;
};
type ThemedLine = {
  readonly color: string | undefined;
  /** In inches. */
  readonly width: number | undefined;
  readonly pattern: number | undefined;
  readonly begin: number | undefined;
  readonly end: number | undefined;
};

/** The first element of that name, however deep; names stand here without what is before their colon. */
function deep(
  element: XmlElement | undefined,
  ...names: readonly string[]
): XmlElement | undefined {
  const [name, ...rest] = names;
  if (name === undefined || element === undefined) return element;
  const left = [...elementsOf(element)];
  // oxlint-disable-next-line no-restricted-syntax -- a list that grows while it is worked off
  for (let one = left.shift(); one !== undefined; one = left.shift()) {
    if (localName(one) === name) return deep(one, ...rest);
    left.push(...elementsOf(one));
  }
  return undefined;
}
const localName = ({ name }: XmlElement): string => name.slice(name.indexOf(':') + 1);
const listIn = (element: XmlElement | undefined, ...names: readonly string[]): XmlElement[] => {
  const list = deep(element, ...names);
  return list === undefined ? [] : elementsOf(list);
};

/** The colors of a theme by the numbers of the cells. */
const NAMES = ['dk1', 'lt1', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6'];
const isKnown = (value: number): boolean => value >= 0 && value < 1000;

type Colors = (name: string) => string | undefined;

/** The color in an element, with all that is to be done to it. `own` is what `phClr` stands for. */
function colorIn(
  holder: XmlElement | undefined,
  own: string | undefined,
  named: Colors,
): string | undefined {
  const [element] = holder === undefined ? [] : elementsOf(holder);
  if (element === undefined) return undefined;
  const value = element.attrs['val'] ?? '';
  const kind = localName(element);
  const color =
    kind === 'srgbClr'
      ? /^[\da-f]{6}$/iu.test(value)
        ? `#${value.toLowerCase()}`
        : undefined
      : kind === 'sysClr'
        ? `#${element.attrs['lastClr'] ?? (value === 'window' ? 'ffffff' : '000000')}`
        : value === 'phClr'
          ? own
          : named(value);
  if (color === undefined) return undefined;
  return elementsOf(element).reduce((now, change) => {
    const part = numberOf(change.attrs['val'], 100_000) / 100_000;
    const by = localName(change);
    if (by === 'tint') return mixed('#ffffff', now, part);
    if (by === 'shade') return mixed('#000000', now, part);
    if (by === 'lumMod') return changed(now, 1, part);
    if (by === 'lumOff') return changed(now, 1, 1, part);
    return by === 'satMod' ? changed(now, part, 1) : now;
  }, color);
}

const variantOf = (sheet: Sheet, name: string): number => {
  const value = sheet.number(name);
  return isKnown(value) ? value : 0;
};

export function themeOf(file: XmlElement): Theme {
  const scheme = deep(file, 'clrScheme');
  const base = new Map(
    (scheme === undefined ? [] : elementsOf(scheme)).map((one) => [
      localName(one),
      colorIn(one, undefined, () => undefined),
    ]),
  );
  const ALSO: Readonly<Record<string, string>> = { tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' };
  const named: Colors = (name) => base.get(ALSO[name] ?? name);
  const back = colorIn(deep(scheme, 'bkgnd'), undefined, named) ?? '#ffffff';
  const variants = listIn(scheme, 'variationClrSchemeLst').map((variant) =>
    elementsOf(variant).map((one) => colorIn(one, undefined, named)),
  );
  const ways = listIn(file, 'variationStyleSchemeLst').map((variant) => elementsOf(variant));
  const [shapes, lines] = [deep(file, 'fmtScheme'), deep(file, 'fmtConnectorScheme')];
  const fills = listIn(shapes, 'fillStyleLst');
  const strokes = [listIn(shapes, 'lnStyleLst'), listIn(lines, 'lnStyleLst')] as const;
  const ends = [
    listIn(file, 'fmtSchemeLineStyles'),
    listIn(file, 'fmtConnectorSchemeLineStyles'),
  ] as const;
  const fonts = [
    listIn(file, 'fontStylesGroup', 'fontStyles'),
    listIn(file, 'fontStylesGroup', 'connectorFontStyles'),
  ] as const;

  const colorOf = (sheet: Sheet, cell: string): string | undefined => {
    const index = sheet.number(cell, 100);
    if (index === 8) return back;
    if (index < 100) return named(NAMES[index] ?? '');
    return variants[variantOf(sheet, 'VariationColorIndex')]?.[index % 100] ?? named('accent1');
  };
  /** Which way of those that the theme has, from 1. 0 is none of them. */
  const wayOf = (sheet: Sheet, cell: string, name: string): number => {
    const index = sheet.number(cell, 100);
    if (index < 100) return index;
    const variant = ways[variantOf(sheet, 'VariationStyleIndex')]?.[index % 100];
    return numberOf(variant?.attrs[name], 1);
  };
  return {
    name: deep(scheme, 'schemeID')?.attrs['schemeEnum'],
    fill(sheet) {
      const own = colorOf(sheet, 'QuickStyleFillColor');
      const way = wayOf(sheet, 'QuickStyleFillMatrix', 'fillIdx');
      const fill = fills[way - 1];
      if (fill === undefined) return own === undefined ? undefined : { from: own, to: undefined };
      if (localName(fill) !== 'gradFill') {
        const color = colorIn(fill, own, named);
        return color === undefined ? undefined : { from: color, to: undefined };
      }
      const stops = listIn(fill, 'gsLst').map((stop) => colorIn(stop, own, named));
      const [first, last] = [stops[0], stops.at(-1)];
      return first === undefined
        ? undefined
        : { from: first, to: last === first ? undefined : last };
    },
    line(sheet, isLine) {
      const own = colorOf(sheet, 'QuickStyleLineColor');
      const way = wayOf(sheet, 'QuickStyleLineMatrix', 'lineIdx');
      const at = isLine ? 1 : 0;
      const stroke = strokes[at][way - 1];
      const more = deep(ends[at][way - 1], 'lineEx')?.attrs;
      return {
        color: stroke === undefined ? own : colorIn(deep(stroke, 'solidFill'), own, named),
        // 12700 to a point
        width: stroke === undefined ? undefined : numberOf(stroke.attrs['w'], 9525) / 914_400,
        pattern: more === undefined ? undefined : numberOf(more['pattern'], 1),
        begin: more === undefined ? undefined : numberOf(more['start'], 0),
        end: more === undefined ? undefined : numberOf(more['end'], 0),
      };
    },
    font(sheet, isLine) {
      const own = colorOf(sheet, 'QuickStyleFontColor');
      const way = wayOf(sheet, 'QuickStyleFontMatrix', 'fontIdx');
      const color = colorIn(deep(fonts[isLine ? 1 : 0][way - 1], 'color'), own, named);
      // Asked for: letters that can be read on the paper, where nothing lies behind them
      const isOnPaper = sheet.number('FillPattern', 1) === 0 && !isLine;
      const mayChange = Math.trunc(sheet.number('QuickStyleVariation') / 2) % 2 === 1;
      const isPale = color !== undefined && Math.min(...rgbOf(color)) > 0.8;
      return color === undefined || (isPale && isOnPaper && mayChange) ? named('dk1') : color;
    },
  };
}
