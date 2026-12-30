/** What a line looks like, as marks. */
import { reachOf } from '../body';
import { add, type Point } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import { arrowAt, type DrawnArrow } from '../lines/arrows';
import { besideLine } from '../lines/route';
import type { Line } from '../model';
import { flattened, pathText } from '../shapes/path';
import type { Said } from '../shapes/saying';
import { guideOn } from './along';
import { alongText } from './alongText';
import { bodyMarks } from './bodyMarks';
import { fadedWords } from './fading';
import { flowingDashes, flowMarks } from './flow';
import { hopping, linePath } from './hops';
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
export function lineMark(drawnLine: Drawn, { measure, live }: DrawOptions): Mark {
  const { points, said } = drawnLine;
  const line = drawnLine.ruled ?? drawnLine.line;
  const { look } = line;
  const [first, second, last, beforeLast] = [points[0], points[1], points.at(-1), points.at(-2)];
  if (first === undefined || second === undefined || last === undefined || beforeLast === undefined)
    return mark('g', {}, [], line.id);
  const start = arrowAt(line.start, first, second, look.strokeWidth, true);
  const end = arrowAt(line.end, last, beforeLast, look.strokeWidth);
  const drawn = [start?.line ?? first, ...points.slice(1, -1), end?.line ?? last];
  const path = linePath(drawn, line);
  const d = pathText(path);
  const { jump } = line;
  const hops = drawnLine.hops ?? [];
  const ink = look.stroke ?? 'none';
  const way = mark('path', {
    d: jump === undefined ? d : pathText(hopping(path, hops, jump, look.strokeWidth)),
    fill: 'none',
    ...pen(look),
    ...flowingDashes(line.flow, dashes(look)),
  });
  const arrows = [
    { arrow: start, filled: line.start.filled },
    { arrow: end, filled: line.end.filled },
  ].flatMap(({ arrow, filled }) =>
    arrow === undefined
      ? []
      : [
          mark('path', {
            d: pathText(arrow.path),
            fill: fillOf(arrow, filled) ?? ink,
            stroke: ink,
            'stroke-width': look.strokeWidth,
            'stroke-linejoin': 'round',
          }),
        ],
  );
  const isWire = line.body?.as === 'wire' || line.body?.as === 'lined';
  const spot = add(besideLine(points, line.textAt), line.textBy);
  const made = mark(
    'g',
    {
      opacity: look.opacity === 1 ? undefined : look.opacity,
      'data-thing': live ? line.id : undefined,
    },
    [
      ...tooltipMarks(line, said, live),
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
          ? [way, ...arrows]
          : [
              ...bodyMarks(line, line.body, isWire ? drawn : points, pen(look)),
              ...(isWire ? arrows : []),
            ],
        line,
        live,
      ),
      ...(look.stroke === undefined ? [] : flowMarks(line.flow, d, ink, look.strokeWidth)),
      ...fadedWords(
        line.textLook.along === undefined
          ? lineText(said?.text ?? line.text, line.textLook, spot, measure)
          : alongText(said?.text ?? line.text, line.textLook, guideOn(flattened(path)), measure),
        look.fade,
      ),
      ...numberMarks(said, besideLine(points, { x: -0.5, y: 0 }), true, measure),
    ],
    line.id,
  );
  return linked(made, line.link, live);
}
