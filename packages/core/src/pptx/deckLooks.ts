/** Fills, lines and shadows of a PowerPoint file as ours. */
import type { StyleId } from '../brands';
import type { XmlElement } from '../file/xml';
import { NO_ARROW, type Arrow, type Look } from '../model';
import { MOST_STOPS, type Paint } from '../paint';
import { soundShade } from '../shade';
import type { DeckTheme, Ink, StyleOf } from './deckColors';
import { allIn, degreesFrom, into, partFrom, pixels, tidy } from './deckXml';

export type Painter = Pick<DeckTheme, 'inkIn' | 'fills' | 'lines' | 'effects'> & {
  readonly styleOf: StyleOf;
};
export type Filling = {
  readonly look: Pick<Look, 'fill' | 'gradient' | 'gradientTo' | 'paints'>;
  readonly alpha: number;
  readonly style: StyleId | undefined;
  /** A picture that fills it. */
  readonly blip?: XmlElement | undefined;
};
const NOTHING: Filling = {
  look: { fill: undefined, gradient: undefined, gradientTo: 'south' },
  alpha: 1,
  style: undefined,
};

const plain = (ink: Ink, painter: Painter): Filling => ({
  look: { ...NOTHING.look, fill: ink.color },
  alpha: ink.alpha,
  style: painter.styleOf(ink),
});

const WAYS = ['east', 'south', 'west', 'north'] as const;
function gradient(element: XmlElement, painter: Painter, own?: Ink): Filling | undefined {
  const stops = allIn(into(element, 'gsLst'), 'gs')
    .flatMap((stop) => {
      const ink = painter.inkIn(stop, own);
      return ink === undefined ? [] : [{ ink, at: partFrom(stop.attrs['pos']) ?? 0 }];
    })
    .toSorted((a, b) => a.at - b.at);
  const [first, last] = [stops[0], stops.at(-1)];
  if (first === undefined || last === undefined) return undefined;
  const isRound = into(element, 'path') !== undefined;
  const angle = degreesFrom(into(element, 'lin')?.attrs['ang']) ?? 0;
  const way = isRound ? 'radial' : WAYS[angle / 90];
  const isPlain =
    stops.length === 2 && first.at === 0 && last.at === 1 && first.ink.alpha === last.ink.alpha;
  const start = plain(first.ink, painter);
  if (isPlain && way !== undefined)
    return { ...start, look: { ...start.look, gradient: last.ink.color, gradientTo: way } };
  const paint: Paint = {
    as: isRound ? 'radial' : 'linear',
    ...(isRound ? {} : { angle: (angle + 90) % 360 }),
    stops: stops
      .slice(0, MOST_STOPS)
      .map(({ ink: { color, alpha }, at }) =>
        alpha < 1 ? { at, color, opacity: alpha } : { at, color },
      ),
  };
  // What is seen through the paint is the paper, and not a color below it
  return { ...NOTHING, look: { ...NOTHING.look, paints: [paint] } };
}

/** What an element says of a fill: nothing at all, or also that there is none. `outer` is that of the group. */
export function fillIn(
  holder: XmlElement | undefined,
  painter: Painter,
  { own, outer }: { readonly own?: Ink | undefined; readonly outer?: Filling | undefined } = {},
): Filling | undefined {
  const found = allIn(holder).flatMap((element): (Filling | undefined)[] => {
    switch (element.name) {
      case 'noFill': {
        return [NOTHING];
      }
      case 'solidFill': {
        const ink = painter.inkIn(element, own);
        return [ink && plain(ink, painter)];
      }
      case 'gradFill': {
        return [gradient(element, painter, own)];
      }
      case 'blipFill': {
        return [{ ...NOTHING, blip: element }];
      }
      case 'pattFill': {
        // From afar a pattern is its two colors together, and the one behind is most of it
        const back = painter.inkIn(into(element, 'bgClr'), own);
        const front = painter.inkIn(into(element, 'fgClr'), own);
        const ink = back ?? front;
        return [ink && plain(ink, painter)];
      }
      case 'grpFill': {
        return [outer];
      }
      default: {
        return [];
      }
    }
  });
  return found.find((one) => one !== undefined);
}
/** The fill that a shape asks its theme for. */
export function fillBy(reference: XmlElement | undefined, painter: Painter): Filling | undefined {
  const at = Number(reference?.attrs['idx'] ?? 0);
  if (reference === undefined || !(at > 0)) return undefined;
  const own = painter.inkIn(reference);
  const list = painter.fills[(at % 1000) - 1];
  return fillIn(list && { name: '', attrs: {}, children: [list] }, painter, { own });
}

export type Stroke = {
  readonly look: Pick<Look, 'stroke' | 'strokeWidth' | 'dash'>;
  readonly alpha: number;
  readonly style: StyleId | undefined;
  readonly start: Arrow;
  readonly end: Arrow;
};
const NO_LINE: Stroke = {
  look: { stroke: undefined, strokeWidth: 1, dash: [] },
  alpha: 1,
  style: undefined,
  start: NO_ARROW,
  end: NO_ARROW,
};
const DASHES: Readonly<Record<string, readonly number[]>> = {
  dot: [1, 3],
  sysDot: [1, 1],
  dash: [4, 3],
  sysDash: [3, 1],
  lgDash: [8, 3],
  dashDot: [4, 3, 1, 3],
  lgDashDot: [8, 3, 1, 3],
  lgDashDotDot: [8, 3, 1, 3, 1, 3],
  sysDashDot: [3, 1, 1, 1],
  sysDashDotDot: [3, 1, 1, 1, 1, 1],
};
const HEADS: Readonly<Record<string, string>> = {
  stealth: 'classic',
  triangle: 'block',
  arrow: 'open',
  oval: 'oval',
  diamond: 'diamond',
};
const LONG: Readonly<Record<string, number>> = { sm: 2, med: 3, lg: 5 };
function headFrom(element: XmlElement | undefined, width: number): Arrow {
  const { type = 'none', w = 'med', len = 'med' } = element?.attrs ?? {};
  const head = HEADS[type];
  if (head === undefined) return NO_ARROW;
  const isThin = len === 'lg' && w !== 'lg' && head !== 'oval';
  // Signs grow with the line, which is not less than a pixel wide for them
  const size = Math.max(1, (LONG[len] ?? 3) * Math.max(1, width) - width);
  return { head: isThin ? `${head}Thin` : head, size, filled: head !== 'open' };
}

/** The first of these that says something of a line gives its color, and each the rest that those before leave open. */
export function strokeIn(
  elements: readonly (XmlElement | undefined)[],
  painter: Painter,
  own?: Ink,
): Stroke {
  const known = elements.filter((one) => one !== undefined);
  const first = <T>(ask: (one: XmlElement) => T | undefined): T | undefined =>
    known.map(ask).find((one) => one !== undefined);
  const filling = first((one) => fillIn(one, painter, { own }));
  const width = first((one) => pixels(one.attrs['w'])) ?? 1;
  const heads = {
    start: headFrom(
      first((one) => into(one, 'headEnd')),
      width,
    ),
    end: headFrom(
      first((one) => into(one, 'tailEnd')),
      width,
    ),
  };
  const { look, alpha = 1, style } = filling ?? {};
  const stroke = look?.fill ?? look?.paints?.[0]?.stops[0]?.color;
  if (stroke === undefined) return { ...NO_LINE, ...heads };
  const dashes = first((one): readonly number[] | undefined => {
    const name = into(one, 'prstDash')?.attrs['val'];
    if (name !== undefined) return DASHES[name] ?? [];
    const listed = into(one, 'custDash');
    return (
      listed &&
      allIn(listed, 'ds').flatMap(({ attrs }) => [
        partFrom(attrs['d']) ?? 1,
        partFrom(attrs['sp']) ?? 1,
      ])
    );
  });
  // Ours are for a line that is at least a pixel wide
  const by = width / Math.max(1, width);
  const dash = (dashes ?? []).map((long) => Math.max(0, long * by));
  return { look: { stroke, strokeWidth: Math.max(0, width), dash }, alpha, style, ...heads };
}
/** The line of a shape: what it says of it, over what it asks its theme for. */
export function strokeOf(
  elements: readonly (XmlElement | undefined)[],
  reference: XmlElement | undefined,
  painter: Painter,
): Stroke {
  const at = Number(reference?.attrs['idx'] ?? 0);
  const themed = at > 0 ? painter.lines[at - 1] : undefined;
  return strokeIn([...elements, themed], painter, reference && painter.inkIn(reference));
}

/** The shadow of a shape: its own, or the one that it asks its theme for. */
export function shadowIn(
  holder: XmlElement | undefined,
  reference: XmlElement | undefined,
  painter: Painter,
): Pick<Look, 'shadow' | 'shade'> {
  const at = Number(reference?.attrs['idx'] ?? 0);
  const own = into(holder, 'effectLst');
  const list = own ?? into(painter.effects[at - 1], 'effectLst');
  const shadow = into(list, 'outerShdw');
  const ink = painter.inkIn(shadow, reference && painter.inkIn(reference));
  if (shadow === undefined || ink === undefined) return { shadow: false };
  const [far, way] = [
    pixels(shadow.attrs['dist']) ?? 0,
    ((degreesFrom(shadow.attrs['dir']) ?? 0) * Math.PI) / 180,
  ];
  return {
    shadow: true,
    shade: soundShade({
      color: ink.color,
      opacity: ink.alpha,
      x: tidy(far * Math.cos(way)),
      y: tidy(far * Math.sin(way)),
      blur: tidy(pixels(shadow.attrs['blurRad']) ?? 0),
    }),
  };
}
