/** Fills, lines and shadows in a PowerPoint file. */
import type { XmlElement } from '../file/xml';
import type { Look } from '../model';
import { SHADE } from '../shade';
import type { Edge } from '../shapes/place';
import type { Styled } from '../style';
import type { SlideTheme } from '../theme';
import { colorOf, degrees, emu, filled, share, x } from './parts';

export type Painted = {
  readonly theme: SlideTheme | undefined;
  readonly styled?: Styled | undefined;
};

const TURNS = { north: 270, east: 0, south: 90, west: 180 } as const;

export function fillOf(look: Look, { theme, styled }: Painted, fill = look.fill): XmlElement {
  if (fill === undefined) return x('a:noFill');
  const alpha = look.opacity * (look.fade?.fill ?? 1);
  const style = fill === look.fill ? styled?.fill : undefined;
  const first = colorOf(fill, { alpha, theme, style });
  if (look.gradient === undefined || fill !== look.fill) return filled(first);
  const isRound = look.gradientTo === 'radial';
  const stops = [first, colorOf(look.gradient, { alpha })].map((color, i) =>
    x('a:gs', { pos: share(i) }, color),
  );
  const middle = { l: 50_000, t: 50_000, r: 50_000, b: 50_000 };
  return x(
    'a:gradFill',
    { rotWithShape: true },
    x('a:gsLst', {}, ...stops),
    look.gradientTo === 'radial'
      ? x('a:path', { path: 'circle' }, x('a:fillToRect', middle))
      : x('a:lin', { ang: degrees(TURNS[look.gradientTo]), scaled: isRound }),
  );
}

export type Ended = {
  readonly start?: XmlElement | undefined;
  readonly end?: XmlElement | undefined;
};
export function lineOf(
  { stroke, strokeWidth, dash, dashStays }: Edge,
  {
    theme,
    styled,
    alpha = 1,
    start,
    end,
    isRound = false,
  }: Painted & Ended & { readonly alpha?: number; readonly isRound?: boolean | undefined },
  name = 'a:ln',
): XmlElement {
  if (stroke === undefined || strokeWidth <= 0) return x(name, {}, x('a:noFill'));
  // Counted in widths of the line, which a dash of a fixed length is not
  const by = dashStays === true ? 1 / strokeWidth : Math.max(1, strokeWidth) / strokeWidth;
  const pairs = dash.length % 2 === 0 ? dash : [...dash, ...dash];
  const dashes = pairs.flatMap((long, i) =>
    i % 2 === 0
      ? [x('a:ds', { d: share(Math.max(0.1, long * by)), sp: share((pairs[i + 1] ?? long) * by) })]
      : [],
  );
  return x(
    name,
    { w: emu(strokeWidth), cap: isRound ? 'rnd' : undefined },
    filled(colorOf(stroke, { alpha, theme, style: styled?.stroke })),
    dashes.length === 0 ? undefined : x('a:custDash', {}, ...dashes),
    x('a:round'),
    start,
    end,
  );
}

export function shadowOf({ shadow, shade = SHADE, opacity }: Look): XmlElement | undefined {
  if (!shadow) return undefined;
  const { color, x: across, y: down, blur, opacity: dark } = shade;
  return x(
    'a:effectLst',
    {},
    x(
      'a:outerShdw',
      {
        blurRad: emu(blur),
        dist: emu(Math.hypot(across, down)),
        dir: degrees((Math.atan2(down, across) * 180) / Math.PI),
        algn: 'ctr',
        rotWithShape: false,
      },
      colorOf(color, { alpha: dark * opacity }),
    ),
  );
}
