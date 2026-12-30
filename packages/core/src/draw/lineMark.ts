/** What a line looks like, as marks. */
import { reachOf } from '../body';
import { add, type Box, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { arrowAt, type DrawnArrow } from '../lines/arrows';
import { besideLine } from '../lines/route';
import type { Line } from '../model';
import { flattened, partOfPath, pathText, type Path } from '../shapes/path';
import type { Said } from '../shapes/saying';
import { guideOn } from './along';
import { alongText } from './alongText';
import { bodyMarks } from './bodyMarks';
import { areaOf } from './borderMarks';
import { fadedWords } from './fading';
import { flowingDashes, flowMarks } from './flow';
import { hopping, linePath } from './hops';
import { handWay, lineInk, linePaints } from './lineLook';
import { numberMarks } from './numberMarks';
import { lineText } from './textMarks';
import { dashes, inStyle, linked, pen, tooltipMarks, type DrawOptions } from './thingParts';

/** A line with its way, and with what it says when that is not what is written on it. */
type Drawn = {
  readonly line: Line;
  readonly points: readonly Point[];
  readonly said: Said | undefined;
  readonly ruled?: Line | undefined;
  readonly hops?: readonly Point[] | undefined;
};
/** What fills the sign at an end; nothing where it is the color of the line. */
function fillOf({ fills }: DrawnArrow, isFilled: boolean): string | undefined {
  if (fills === false) return 'none';
  return fills === 'always' || (fills === true && isFilled) ? undefined : '#ffffff';
}
/** The line as far as it is drawn while a motion draws it: along its curves, and with its sign at the end that moves on. */
function partly(now: Drawn): Drawn {
  const line = now.ruled ?? now.line;
  const { drawn = 1 } = line.look;
  if (drawn >= 1) return now;
  const points = flattened(partOfPath(linePath(now.points, line), drawn));
  const look = { ...line.look, rounded: false };
  return { ...now, points, ruled: { ...line, look, curved: false } };
}
/** The line as far as its signs, and with its hops over others. */
function formOf(now: Drawn) {
  const { points } = now;
  const line = now.ruled ?? now.line;
  const { look, jump } = line;
  const [first, second, last, beforeLast] = [points[0], points[1], points.at(-1), points.at(-2)];
  if (first === undefined || second === undefined || last === undefined || beforeLast === undefined)
    return undefined;
  const start = arrowAt(line.start, first, second, look.strokeWidth, true);
  const end = arrowAt(line.end, last, beforeLast, look.strokeWidth);
  const drawn = [start?.line ?? first, ...points.slice(1, -1), end?.line ?? last];
  const path = linePath(drawn, line);
  const form = jump === undefined ? path : hopping(path, now.hops ?? [], jump, look.strokeWidth);
  const signs = [
    { arrow: start, filled: line.start.filled },
    { arrow: end, filled: line.end.filled },
  ].flatMap(({ arrow, filled }) => {
    if (arrow === undefined) return [];
    const fill = fillOf(arrow, filled);
    return [{ arrow, fill, isInked: fill === undefined }];
  });
  return { line, drawn, path, form, signs };
}
/** The way of a line, and the box that the paints over it go through. */
export function lineAround(now: Drawn): { way: Path; area: Box | undefined } | undefined {
  const formed = formOf(now);
  if (formed === undefined) return undefined;
  return { way: formed.path, area: areaOf(lineInk(formed.line, formed.form, formed.signs)) };
}
/** All of the line but its words. */
function strokeMarks(now: Drawn, live: boolean): Mark[] {
  const made = formOf(now);
  if (made === undefined) return [];
  const { line, drawn, path, form, signs } = made;
  const { look } = line;
  const d = pathText(path);
  const ink = look.stroke ?? 'none';
  const formed = form === path ? d : pathText(form);
  const way = handWay(line, form, formed) ?? [
    mark('path', {
      d: formed,
      fill: 'none',
      ...pen(look),
      'stroke-linecap': look.border?.cap,
      ...flowingDashes(line.flow, dashes(look)),
    }),
  ];
  const arrows = signs.map(({ arrow, fill }) =>
    mark('path', {
      d: pathText(arrow.path),
      fill: fill ?? ink,
      stroke: ink,
      'stroke-width': look.strokeWidth,
      'stroke-linejoin': 'round',
    }),
  );
  const isWire = line.body?.as === 'wire' || line.body?.as === 'lined';
  return [
    ...(live
      ? [
          mark('path', {
            d,
            fill: 'none',
            stroke: 'transparent',
            'stroke-width': Math.max(12, look.strokeWidth + 8, 2 * reachOf(line.body)),
            'pointer-events': 'stroke',
          }),
        ]
      : []),
    ...inStyle(
      line.body === undefined
        ? [...way, ...arrows, ...linePaints(line, form, signs)]
        : [
            ...bodyMarks(line, line.body, isWire ? drawn : now.points, pen(look)),
            ...(isWire ? arrows : []),
          ],
      line,
      live,
    ),
    ...(look.stroke === undefined ? [] : flowMarks(line.flow, d, ink, look.strokeWidth)),
  ];
}
/** `whole`: the line as it is when all of it is drawn. Its words stand where they do then. */
export function lineMark(whole: Drawn, { measure, live }: DrawOptions): Mark {
  const { said } = whole;
  const line = whole.ruled ?? whole.line;
  const { look } = line;
  const spot = add(besideLine(whole.points, line.textAt), line.textBy);
  const text = said?.text ?? line.text;
  const words = (): Mark[] =>
    line.textLook.along === undefined
      ? lineText(text, line.textLook, spot, measure)
      : alongText(text, line.textLook, guideOn(flattened(linePath(whole.points, line))), measure);
  const made = mark(
    'g',
    {
      opacity: look.opacity === 1 ? undefined : look.opacity,
      'data-thing': live ? line.id : undefined,
    },
    [
      ...tooltipMarks(line, said, live),
      ...strokeMarks(partly(whole), live),
      ...(whole.points.length < 2 ? [] : fadedWords(words(), look.fade)),
      ...numberMarks(said, besideLine(whole.points, { x: -0.5, y: 0 }), true, measure),
    ],
    line.id,
  );
  return linked(made, line.link, live);
}
