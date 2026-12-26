/** The forms of shapes in a PowerPoint file: one that it knows by name, or the way around it. */
import type { Box, Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import type { XmlElement } from '../file/xml';
import type { Shape } from '../model';
import { radiusOf } from '../shapes/forms';
import type { Move, Path } from '../shapes/path';
import { degrees, emu, share, x } from './parts';

const MOVE = /(?<by>[MLCZ])(?<numbers>[^MLCZ]*)/gu;
/** The way that the `d` of a mark describes. The marks of a drawing have no other moves than these. */
export function pathIn(text: string): Path {
  return Array.from(text.matchAll(MOVE), ({ groups }): Move => {
    const numbers = (groups?.['numbers'] ?? '').match(/-?[\d.]+(?:e-?\d+)?/gu)?.map(Number) ?? [];
    const at = (i: number): Point => ({ x: numbers[i] ?? 0, y: numbers[i + 1] ?? 0 });
    const by = groups?.['by'];
    if (by === 'Z') return { by: 'close' };
    if (by === 'C') return { by: 'curve', one: at(0), two: at(2), to: at(4) };
    return { by: by === 'M' ? 'jump' : 'line', to: at(0) };
  });
}

const point = ({ x: across, y: down }: Point): XmlElement =>
  x('a:pt', { x: emu(across), y: emu(down) });
const moved = (move: Move): XmlElement => {
  if (move.by === 'close') return x('a:close');
  if (move.by === 'curve')
    return x('a:cubicBezTo', {}, point(move.one), point(move.two), point(move.to));
  return x(move.by === 'jump' ? 'a:moveTo' : 'a:lnTo', {}, point(move.to));
};

/** The middles of the sides, in the order in which a rectangle has them: a line can be tied to each. `at` is what the format calls them. */
export const SITES = [
  { x: 0.5, y: 0, way: 270, at: ['hc', 't'] },
  { x: 0, y: 0.5, way: 180, at: ['l', 'vc'] },
  { x: 0.5, y: 1, way: 90, at: ['hc', 'b'] },
  { x: 1, y: 0.5, way: 0, at: ['r', 'vc'] },
] as const;

type Own = {
  /** Only a line, with nothing in it. */
  readonly isOpen?: boolean;
  /** Where its text goes, from the corner of the box. Left out, that is all of it. */
  readonly room?: Box | undefined;
};
/** A length that is a part of another one, so that it grows with the shape. */
const partOf = (name: string, of: 'w' | 'h', part: number, whole: number): XmlElement =>
  x('a:gd', { name, fmla: `*/ ${of} ${String(emu(part))} ${String(Math.max(1, emu(whole)))}` });
/** A form of our own, in a box of that size. */
export function ownForm(
  path: Path,
  { width, height }: Size,
  { isOpen = false, room }: Own = {},
): XmlElement {
  const sites = SITES.map((site) =>
    x('a:cxn', { ang: degrees(site.way) }, x('a:pos', { x: site.at[0], y: site.at[1] })),
  );
  return x(
    'a:custGeom',
    {},
    x('a:avLst'),
    room === undefined
      ? x('a:gdLst')
      : x(
          'a:gdLst',
          {},
          partOf('tl', 'w', room.x, width),
          partOf('tt', 'h', room.y, height),
          partOf('tr', 'w', room.x + room.width, width),
          partOf('tb', 'h', room.y + room.height, height),
        ),
    x('a:ahLst'),
    x('a:cxnLst', {}, ...sites),
    room === undefined
      ? x('a:rect', { l: 'l', t: 't', r: 'r', b: 'b' })
      : x('a:rect', { l: 'tl', t: 'tt', r: 'tr', b: 'tb' }),
    x(
      'a:pathLst',
      {},
      x(
        'a:path',
        {
          w: emu(width) || undefined,
          h: emu(height) || undefined,
          fill: isOpen ? 'none' : undefined,
        },
        ...path.map(moved),
      ),
    ),
  );
}
export const namedForm = (
  name: string,
  adjust: Readonly<Record<string, number>> = {},
): XmlElement =>
  x(
    'a:prstGeom',
    { prst: name },
    x(
      'a:avLst',
      {},
      ...Object.entries(adjust).map(([key, value]) =>
        x('a:gd', { name: key, fmla: `val ${String(value)}` }),
      ),
    ),
  );

/** How much of its width and height a form that is known by name leaves for a text. */
export const ROOM: Readonly<Record<string, number>> = { ellipse: Math.SQRT1_2, diamond: 0.5 };
/** The name that a form has in PowerPoint, when it looks the same there: it stays that form when it is edited. */
export function nameFor(
  { shape, look, params }: Shape,
  { width, height }: Box,
): XmlElement | undefined {
  if (shape === 'rectangle' || shape === 'image') {
    if (!look.rounded) return namedForm('rect');
    const least = Math.max(1, Math.min(width, height));
    return namedForm('roundRect', { adj: share(radiusOf(width, height, params) / least) });
  }
  if (look.rounded) return undefined;
  if (shape === 'ellipse') return namedForm('ellipse');
  return shape === 'rhombus' ? namedForm('diamond') : undefined;
}

/** Where something is: its box before it is turned, and how far that is. */
export const placeAt = (
  name: 'a:xfrm' | 'p:xfrm',
  box: Box,
  { rotation = 0, flipH, flipV }: { rotation?: number; flipH?: boolean; flipV?: boolean } = {},
): XmlElement =>
  x(
    name,
    {
      rot: degrees(rotation) === 0 ? undefined : degrees(rotation),
      flipH: flipH === true ? true : undefined,
      flipV: flipV === true ? true : undefined,
    },
    x('a:off', { x: emu(box.x), y: emu(box.y) }),
    x('a:ext', { cx: emu(Math.max(0, box.width)), cy: emu(Math.max(0, box.height)) }),
  );
