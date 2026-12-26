/** Forms that were drawn by hand in a PowerPoint file: the moves of a pen, and the sums that say where it goes. */
import type { Point } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import type { XmlElement } from '../file/xml';
import { sweep } from '../shapes/arcs';
import { CLOSE, curve, jump, line, type Path } from '../shapes/path';
import { allIn, into } from './deckXml';

/** A length in an own form: a number, or one of the names that the format has for lengths of the shape. */
export function lengthIn(names: ReadonlyMap<string, number>, value: string | undefined): number {
  const number = names.get(value ?? '') ?? Number(value);
  return Number.isFinite(number) ? number : 0;
}
const turn = (value: number): number => ((value / 60_000) * Math.PI) / 180;
const SUMS: Readonly<Record<string, (x: number, y: number, z: number) => number>> = {
  val: (x) => x,
  '*/': (x, y, z) => (z === 0 ? 0 : (x * y) / z),
  '+-': (x, y, z) => x + y - z,
  '+/': (x, y, z) => (z === 0 ? 0 : (x + y) / z),
  '?:': (x, y, z) => (x > 0 ? y : z),
  abs: (x) => Math.abs(x),
  min: (x, y) => Math.min(x, y),
  max: (x, y) => Math.max(x, y),
  pin: (x, y, z) => Math.min(z, Math.max(x, y)),
  sqrt: (x) => Math.sqrt(Math.max(0, x)),
  mod: (x, y, z) => Math.hypot(x, y, z),
  sin: (x, y) => x * Math.sin(turn(y)),
  cos: (x, y) => x * Math.cos(turn(y)),
  tan: (x, y) => x * Math.tan(turn(y)),
  at2: (x, y) => (Math.atan2(y, x) * 180 * 60_000) / Math.PI,
  cat2: (x, y, z) => x * Math.cos(Math.atan2(z, y)),
  sat2: (x, y, z) => x * Math.sin(Math.atan2(z, y)),
};
/** What an own form works out before it is drawn, one after the other. */
export function workedOut(form: XmlElement, { width: w, height: h }: Size): Map<string, number> {
  const short = Math.min(w, h);
  const names = new Map<string, number>([
    ['l', 0],
    ['t', 0],
    ['r', w],
    ['b', h],
    ['w', w],
    ['h', h],
    ['hc', w / 2],
    ['vc', h / 2],
    ['ss', short],
    ['ls', Math.max(w, h)],
  ]);
  ['w', 'h', 'ss'].forEach((name) => {
    [2, 3, 4, 5, 6, 8, 10, 12, 16, 32].forEach((by) => {
      names.set(`${name}d${String(by)}`, (names.get(name) ?? 0) / by);
    });
  });
  const guides = ['avLst', 'gdLst'].flatMap((list) => allIn(into(form, list), 'gd'));
  guides.forEach(({ attrs }) => {
    const [does = '', ...rest] = (attrs['fmla'] ?? '').trim().split(/\s+/u);
    const [x = 0, y = 0, z = 0] = rest.map((one) => lengthIn(names, one));
    const value = Object.hasOwn(SUMS, does) ? SUMS[does]?.(x, y, z) : undefined;
    if (attrs['name'] !== undefined && value !== undefined) names.set(attrs['name'], value);
  });
  return names;
}

export function pathIn(element: XmlElement, names: ReadonlyMap<string, number>): Path {
  const moves: Path[number][] = [];
  let at: Point = { x: 0, y: 0 };
  let start = at;
  allIn(element).forEach((move) => {
    const points = allIn(move, 'pt').map(({ attrs }) => ({
      x: lengthIn(names, attrs['x']),
      y: lengthIn(names, attrs['y']),
    }));
    const [one, two, three] = points;
    if (move.name === 'close') {
      moves.push(CLOSE);
      at = start;
    } else if (move.name === 'moveTo' && one !== undefined) {
      moves.push(jump(one.x, one.y));
      [at, start] = [one, one];
    } else if (move.name === 'lnTo' && one !== undefined) {
      moves.push(line(one.x, one.y));
      at = one;
    } else if (move.name === 'quadBezTo' && one !== undefined && two !== undefined) {
      const near = (end: Point): [number, number] => [
        end.x + ((one.x - end.x) * 2) / 3,
        end.y + ((one.y - end.y) * 2) / 3,
      ];
      moves.push(curve(...near(at), ...near(two), two.x, two.y));
      at = two;
    } else if (three !== undefined && one !== undefined && two !== undefined) {
      moves.push(curve(one.x, one.y, two.x, two.y, three.x, three.y));
      at = three;
    } else if (move.name === 'arcTo') {
      const { attrs } = move;
      const size = { x: lengthIn(names, attrs['wR']), y: lengthIn(names, attrs['hR']) };
      const [from, by] = ['stAng', 'swAng'].map(
        (name) => ((lengthIn(names, attrs[name]) / 60_000) * Math.PI) / 180,
      );
      const center = {
        x: at.x - size.x * Math.cos(from ?? 0),
        y: at.y - size.y * Math.sin(from ?? 0),
      };
      const round = sweep(center, size, 0, { from: from ?? 0, by: by ?? 0 });
      moves.push(...round);
      const last = round.at(-1);
      if (last !== undefined && last.by !== 'close') at = last.to;
    }
  });
  return moves;
}
