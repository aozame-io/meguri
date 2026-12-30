/** Wardley maps: how much each part is seen, and how far it has evolved. A part that is dragged gets other numbers. */
import type { Color } from '../brands';
import type { Point } from '../canvas/geometry';
import type { Shape, Thing } from '../model';
import { quoted } from '../written/saying';
import type { Kind, Statement } from './kind';
import { counted, foundIn, linesOf, type TextLine } from './lines';
import { sheetFor } from './sheet';
import { labelIn, middleOf, type Side } from './side';
import { shows, titleIn, titleSaid, unquoted, type Title } from './titles';
import { emptyMap, type EmptyMap } from './wardleyMap';
import { MARK, tellRest, type Spot } from './wardleyParts';
import { ANNOTATION, ANNOTATIONS, isPlainName, PART, PIPELINE, SKIPPED } from './wardleyText';

const [DOT, BAR] = [14, 28];
const FILLS: Readonly<Record<string, Color>> = {
  build: '#e2e8f0',
  buy: '#fde68a',
  outsource: '#fbcfe8',
  market: '#bae6fd',
};
const decimal = (value: number): string => {
  const said = String(Math.round(Math.min(1, Math.max(0, value)) * 100) / 100);
  return said.includes('.') ? said : `${said}.0`;
};
/** Where one stands on the map. */
function placeOn(shape: Shape, side: Side): { seen: string; far: string } | undefined {
  const map = side.named('map');
  if (map === undefined) return undefined;
  const [box, { x, y }] = [side.boxOf(map), middleOf(side.boxOf(shape))];
  return {
    seen: decimal((box.y + box.height - y) / box.height),
    far: decimal((x - box.x) / box.width),
  };
}
/** Where the words of the marks begin: on the map where the text says so, or else beside it. */
function listAt({ spotOf, wide, top }: EmptyMap, lines: readonly TextLine[], count: number): Point {
  const { seen, far } =
    lines.map(({ said }) => ANNOTATIONS.exec(said)?.groups).find((one) => one !== undefined) ?? {};
  if (seen === undefined) return { x: wide + 16, y: top + 8 };
  const { x, y } = spotOf(seen, far);
  const bottom = spotOf('0', '0').y - count * MARK.height;
  return { x: Math.min(x, wide - MARK.width), y: Math.max(top, Math.min(y, bottom)) };
}
export const WARDLEY: Kind = {
  header: /^wardley(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^wardley(?:-beta)?(?!\S)/iu);
    const keys = new Map<string, string>();
    const sheet = sheetFor({
      ...home,
      name(id, key) {
        keys.set(id, key);
        home.name?.(id, key);
      },
    });
    const { draw, things } = sheet;
    const empty = emptyMap(sheet, lines);
    const { evolution, spotOf } = empty;
    const says: Statement[] = [{ at: head.at }];
    let title: Title | undefined;
    const spots = new Map<string, Spot>();
    const later: (() => void)[] = [];
    const nameOf = counted();
    let inside: { readonly name: string; readonly shape: Shape; readonly y: number } | undefined;
    const dot = (
      key: string,
      { x, y }: Point,
      label: string,
      look: Parameters<typeof draw>[4],
    ): Spot => {
      const box = { x: x - DOT / 2, y: y - DOT / 2, width: DOT, height: DOT };
      return { x, y, shape: draw(key, 'ellipse', box, label, look) };
    };
    const count = lines.filter(({ said }) => ANNOTATION.test(said)).length;
    const list = listAt(empty, lines, count);
    const map = { ...empty, sheet, says, spots, later, nameOf, dot, wrong, list, marks: 0 };
    lines.forEach((line) => {
      const named = titleIn(line, says);
      if (named !== undefined) {
        title = named;
        return;
      }
      if (inside !== undefined && line.said === '}') {
        says.push({ at: line.at, closes: inside.shape.id });
        inside = undefined;
        return;
      }
      if (SKIPPED.test(line.said) || line === evolution) {
        says.push({ at: line.at });
        return;
      }
      const part = foundIn(line, PART);
      if (part !== undefined) {
        const { word, name: written = '', seen, far, dx, dy, how = '', heavy } = part.words;
        const name = unquoted(written);
        // In a pipeline only one number is said, and outside of one there are two
        if (spots.has(name) || (seen === undefined) !== (inside !== undefined)) throw wrong(line);
        const place =
          inside === undefined ? spotOf(seen, far) : { x: spotOf('0', far).x, y: inside.y };
        const isAnchor = word === 'anchor';
        const beside = Number(dx ?? 0) < 0 ? -1 : 1;
        const spot = dot(name, place, name, {
          look: isAnchor
            ? { fill: '#1f2937', stroke: '#1f2937' }
            : { fill: FILLS[how] ?? '#ffffff', stroke: '#1f2937', strokeWidth: 1.5 },
          text:
            Number(dy ?? 0) > 20
              ? { beside: { x: 0, y: 1 }, valign: 'top', wraps: false, size: 11 }
              : {
                  beside: { x: beside, y: 0 },
                  align: beside < 0 ? 'right' : 'left',
                  wraps: false,
                  size: 11,
                  back: '#fcfdff',
                  bold: isAnchor,
                },
          parent: inside?.shape,
        });
        if (heavy !== undefined)
          draw(
            `heavy ${name}`,
            'rectangle',
            { x: place.x + DOT, y: place.y - 26, width: 5, height: 20 },
            '',
            { look: { fill: '#1f2937', stroke: '#1f2937' } },
          );
        spots.set(name, spot);
        const places = {
          far: part.at('far'),
          ...(seen === undefined ? {} : { seen: part.at('seen') }),
        };
        says.push({
          id: spot.shape.id,
          at: line.at,
          isNode: true,
          name,
          parent: inside?.shape.id,
          words: { name: part.at('name'), ...places },
        });
        return;
      }
      const pipeline = foundIn(line, PIPELINE);
      if (pipeline !== undefined) {
        const name = unquoted(pipeline.words['name'] ?? '');
        const above = spots.get(name);
        if (above === undefined || inside !== undefined) throw wrong(line);
        const rest = lines.slice(lines.indexOf(line) + 1);
        const own = rest.slice(
          0,
          Math.max(
            0,
            rest.findIndex(({ said }) => said === '}'),
          ),
        );
        const all = own.map((one) => spotOf('0', PART.exec(one.said)?.groups?.['far']).x);
        const [left, right] = [Math.min(above.x, ...all) - 20, Math.max(above.x, ...all) + 20];
        const y = above.y + DOT / 2 + 4;
        const frame = draw(
          `pipeline ${name}`,
          'swimlane',
          { x: left, y, width: right - left, height: BAR },
          '',
          {
            look: { fill: '#ffffff', stroke: '#1f2937' },
            change: { params: { startSize: 0 }, foldable: false },
          },
        );
        inside = { name, shape: frame, y: y + BAR / 2 };
        says.push({
          id: frame.id,
          at: line.at,
          isNode: true,
          refs: [{ at: pipeline.at('name'), name }],
          least: 1,
        });
        return;
      }
      if (inside !== undefined || !tellRest(line, map)) throw wrong(line);
    });
    later.forEach((one) => {
      one();
    });
    if (empty.shape !== undefined) shows(says, title?.at, empty.shape.id);
    // The lines lie over the map, and under what they join
    const overOf = (thing: Thing): number =>
      thing.kind === 'line'
        ? 1
        : /^(?:map|seen|stage \d+)$/u.test(keys.get(thing.id) ?? '')
          ? 0
          : 2;
    return { things: things.toSorted((a, b) => overOf(a) - overOf(b)), says };
  },
  valuesOf(thing, side) {
    const label = { title: labelIn(thing), label: labelIn(thing).replace(/^\d+\. /u, '') };
    return thing.kind === 'shape' ? { ...label, ...placeOn(thing, side) } : label;
  },
  nameIn(thing) {
    const label = labelIn(thing);
    return label === '' || thing.shape !== 'ellipse' ? undefined : label.replaceAll('\n', ' ');
  },
  write(field, value, old) {
    if (field === 'title') return titleSaid(value);
    if (field === 'seen' || field === 'far') return value;
    if (field !== 'label') return isPlainName(value) && !/^["']/u.test(old) ? value : quoted(value);
    // A line has its words at its end
    if (old === '' || old.startsWith(';'))
      return value === ''
        ? ''
        : `${old === '' ? ' ' : ''}; ${titleSaid(value).replaceAll('\n', ' ')}`;
    return quoted(value);
  },
  fits: (thing, frame) => thing.parent === frame.id,
  anew({ thing, label, name, side }) {
    if (thing.kind !== 'shape' || thing.container || label === '') return undefined;
    const place = placeOn(thing, side);
    if (place === undefined) return undefined;
    const isPart = thing.shape === 'ellipse';
    const own = isPart ? (isPlainName(name) ? name : quoted(name)) : quoted(label);
    return `${isPart ? 'component' : 'note'} ${own} [${place.seen}, ${place.far}]`;
  },
  edge(from, to, label) {
    const [a, b] = [from, to].map((name) => (isPlainName(name) ? name : quoted(name)));
    return `${a ?? ''} -> ${b ?? ''}${label === '' ? '' : `; ${titleSaid(label).replaceAll('\n', ' ')}`}`;
  },
  isPlotted: true,
};
