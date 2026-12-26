/** Lines in a PowerPoint file: connectors that stay tied to their shapes, wherever their way is one that it knows. */
import { add, distance, type Box, type Point } from '../canvas/geometry';
import { faded } from '../draw/fading';
import { hopping, linePath } from '../draw/hops';
import { lineMark } from '../draw/lineMark';
import { boundsOf, type Laid } from '../draw/scene';
import { lineTextBox } from '../draw/textBounds';
import type { XmlElement } from '../file/xml';
import { NO_ARROW, plain, type Arrow, type End, type Line } from '../model';
import { asRuled, pointOn } from '../shapes/place';
import { namedForm, placeAt, SITES } from './forms';
import { grouped, leavesOf, named, pathShape, type Leaf, type Named } from './leaves';
import { lineOf, type Ended } from './looks';
import { share, x } from './parts';
import { shotPicture } from './pictures';
import { hasFormulas, letteringOf, textShape } from './shapes';
import { linkOf, type Sheet } from './sheet';

const HEADS: Readonly<Record<string, string>> = {
  classic: 'stealth',
  classicThin: 'stealth',
  block: 'triangle',
  blockThin: 'triangle',
  open: 'arrow',
  openThin: 'arrow',
  oval: 'oval',
  circle: 'oval',
  diamond: 'diamond',
  diamondThin: 'diamond',
};
/** What can be filled, and is not, has no word in the format. */
const canBeOpen = (head: string): boolean => head === 'open' || head === 'openThin';
const isNone = ({ head }: Arrow): boolean => head === 'none' || head === '';
const isKnown = (arrow: Arrow): boolean =>
  isNone(arrow) || (HEADS[arrow.head] !== undefined && (arrow.filled || canBeOpen(arrow.head)));
/** Signs come in three sizes: two, three and five times as long as the line is wide. */
function headOf(
  name: 'a:headEnd' | 'a:tailEnd',
  arrow: Arrow,
  width: number,
): XmlElement | undefined {
  if (isNone(arrow)) return undefined;
  const times = (arrow.size + width) / Math.max(1, width);
  const len = times < 2.5 ? 'sm' : times < 4 ? 'med' : 'lg';
  const isThin = arrow.head.endsWith('Thin');
  return x(name, { type: HEADS[arrow.head], w: isThin ? 'med' : len, len });
}

const isFlat = (a: Point, b: Point): boolean => Math.abs(a.y - b.y) < 0.5;
const isUp = (a: Point, b: Point): boolean => Math.abs(a.x - b.x) < 0.5;
type Way = { readonly form: XmlElement; readonly place: XmlElement };
/** The way as a connector: straight, with one corner, or with two. Nothing for any other. */
function connectorOf(points: readonly Point[]): Way | undefined {
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined) return undefined;
  const [dx, dy] = [last.x - first.x, last.y - first.y];
  const box: Box = {
    x: Math.min(first.x, last.x),
    y: Math.min(first.y, last.y),
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
  if (points.length === 2) {
    const place = placeAt('a:xfrm', box, { flipH: dx < 0, flipV: dy < 0 });
    return { form: namedForm('straightConnector1'), place };
  }
  const second = points[1] ?? last;
  const isAcross = isFlat(first, second);
  const isRight = points.every((point, i) => {
    const before = points[i - 1];
    if (before === undefined) return true;
    return (i % 2 === 1) === isAcross ? isFlat(before, point) : isUp(before, point);
  });
  if (!isRight || points.length > 4 || Math.abs(dx) < 1 || Math.abs(dy) < 1) return undefined;
  const bend = isAcross ? (second.x - first.x) / dx : (second.y - first.y) / dy;
  const form =
    points.length === 3
      ? namedForm('bentConnector2')
      : namedForm('bentConnector3', { adj1: share(bend) });
  if (isAcross) return { form, place: placeAt('a:xfrm', box, { flipH: dx < 0, flipV: dy < 0 }) };
  // The format begins across, so one that begins down is a turned one: as wide as this is high, around the same middle
  const lying = {
    x: box.x + (box.width - box.height) / 2,
    y: box.y + (box.height - box.width) / 2,
    width: box.height,
    height: box.width,
  };
  return { form, place: placeAt('a:xfrm', lying, { rotation: 90, flipH: dy < 0, flipV: dx > 0 }) };
}

/** Where on its shape a line ends, when that is a place where the format can tie it. */
function tieOf(
  sheet: Sheet,
  name: 'a:stCxn' | 'a:endCxn',
  { thing }: End,
  point: Point,
): XmlElement | undefined {
  const known = thing === undefined ? undefined : sheet.scene.placed.get(thing);
  if (known === undefined || thing === undefined) return undefined;
  const placed = asRuled(known);
  const site = SITES.findIndex((one) => distance(pointOn(placed, one), point) < 1);
  const ties = sheet.ties.get(thing);
  if (site === -1 || ties === undefined) return undefined;
  return x(name, { id: sheet.idOf(thing), idx: ties === 'round' ? site * 2 : site });
}

/** Dashes that move along a line stand still here, but they are there. */
const stilled = (line: Line): Line =>
  line.flow?.as === 'dash' && line.look.dash.length === 0
    ? { ...line, look: { ...line.look, dash: [8, 8], dashStays: true } }
    : line;
const bareOf = (line: Line): Line => ({
  ...line,
  text: [],
  link: undefined,
  tooltip: undefined,
  flow: undefined,
});

/** The stroke of a line in one element, with its signs; nothing for one that takes more. */
function strokeOf(sheet: Sheet, laid: Laid, line: Line, called: Named): XmlElement | undefined {
  const { points, hops = [] } = laid;
  const { look, start, end } = line;
  const [first, last] = [points[0], points.at(-1)];
  if (first === undefined || last === undefined || look.stroke === undefined) return undefined;
  if (look.sketch !== undefined || line.body !== undefined || ![start, end].every(isKnown))
    return undefined;
  const ends: Ended = {
    start: headOf('a:headEnd', start, look.strokeWidth),
    end: headOf('a:tailEnd', end, look.strokeWidth),
  };
  const alpha = look.opacity * (look.fade?.stroke ?? 1);
  const isBent = line.curved && points.length > 2;
  const way = isBent || hops.length > 0 ? undefined : connectorOf(points);
  if (way === undefined) {
    const path = linePath(points, line);
    const { jump } = line;
    const leaf: Leaf = {
      path: jump === undefined ? path : hopping(path, hops, jump, look.strokeWidth),
      fill: undefined,
      fillAlpha: 1,
      stroke: look.stroke,
      strokeAlpha: look.fade?.stroke ?? 1,
      width: look.strokeWidth,
      dash: look.dash.map(
        (long) => long * (look.dashStays === true ? 1 : Math.max(1, look.strokeWidth)),
      ),
    };
    return pathShape(sheet, leaf, look, { called, ends, styled: line.styled });
  }
  const ties = x(
    'p:cNvCxnSpPr',
    {},
    tieOf(sheet, 'a:stCxn', line.from, first),
    tieOf(sheet, 'a:endCxn', line.to, last),
  );
  return x(
    'p:cxnSp',
    {},
    named('p:nvCxnSpPr', called, ties),
    x(
      'p:spPr',
      {},
      way.place,
      way.form,
      lineOf(look, { theme: sheet.theme, styled: line.styled, alpha, ...ends }),
    ),
  );
}

/** A line with its text, from the back to the front. */
export async function lineParts(sheet: Sheet, laid: Laid): Promise<XmlElement[]> {
  const line = stilled(laid.ruled ?? laid.line);
  const text = line.textLook.unseen === true ? [] : (laid.said?.text ?? line.text);
  const words = plain(text);
  const called: Named = {
    id: sheet.idOf(line.id),
    name: line.name ?? (words === '' ? 'Line' : words.replaceAll(/\s+/gu, ' ').slice(0, 60)),
    tells: laid.said?.tooltip ?? line.tooltip,
    link: linkOf(sheet, line.link),
  };
  const one = strokeOf(sheet, laid, line, called);
  const parts: XmlElement[] = one === undefined ? [] : [one];
  if (one === undefined) {
    const { points, hops } = laid;
    const drawn = lineMark(
      { line: bareOf(line), points, hops, said: undefined },
      { measure: sheet.measure, live: false },
    );
    const leaves = leavesOf(faded(drawn, line));
    const { styled, look } = line;
    const shapes = leaves.map((leaf, i) =>
      pathShape(
        sheet,
        leaf,
        { ...look, fill: line.body?.as === 'arrow' ? look.fill : undefined },
        { styled, ...(i === 0 && leaves.length === 1 ? { called } : {}) },
      ),
    );
    const box = boundsOf(sheet.scene, line.id);
    if (shapes.length > 1 && box !== undefined) parts.push(grouped(called, box, shapes));
    else parts.push(...shapes);
  }
  if (words === '') return parts;
  if (hasFormulas(sheet, text)) {
    const shot = await sheet.shoot({
      ...bareOf(line),
      text,
      look: { ...line.look, stroke: undefined, sketch: undefined },
      start: NO_ARROW,
      end: NO_ARROW,
      body: undefined,
    });
    if (shot === undefined) return parts;
    return [...parts, shotPicture(sheet, shot, { id: sheet.nextId(), name: 'Text', tells: words })];
  }
  const around = lineTextBox(laid, sheet.measure);
  if (around === undefined) return parts;
  const box = { ...around, ...add(around, { x: -2, y: 0 }), width: around.width + 4 };
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const written = { text, look: { ...line.textLook, wraps: false, sideways: false }, inset };
  const lettering = letteringOf(sheet, line);
  return [
    ...parts,
    textShape(sheet, { id: sheet.nextId(), name: words.slice(0, 60) }, { box, written, lettering }),
  ];
}
