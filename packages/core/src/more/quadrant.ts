/** Quadrant charts: `Campaign: [0.3, 0.6]`. A point that is dragged gets other numbers. */
import type { Color } from '../brands';
import type { Shape } from '../model';
import { quoted } from '../written/saying';
import type { SketchLook } from '../written/sketch';
import { colorIn, labelOf } from '../written/words';
import type { Kind, Row, Statement } from './kind';
import { drawnAs, counted, foundIn, linesOf } from './lines';
import { quotedWords } from './saidWords';
import { NO_LOOK, sheetFor, titled } from './sheet';
import { labelIn, middleOf, type Side } from './side';

const TITLE = /^title\s+(?<label>\S.*)$/diu;
const AXIS = /^(?<axis>[xy])-axis\s+(?<start>"[^"]*"|.*?)(?<way>\s*--+>\s*(?<end>.*))?$/diu;
const QUADRANT = /^quadrant-(?<number>[1-4])\s+(?<label>\S.*)$/diu;
const POINT =
  /^(?<label>"[^"]*"|[^:[\]"]+?)(?::::(?<worn>\w+))?\s*:\s*\[\s*(?<x>1(?:\.0+)?|0(?:\.\d+)?)\s*,\s*(?<y>1(?:\.0+)?|0(?:\.\d+)?)\s*\]\s*(?<style>.*)$/du;
const CLASS = /^classDef\s+(?<name>\w+)\s+(?<style>.+)$/diu;
const PLAIN = /^[\p{L}\p{N}](?:[\p{L}\p{N} .,_+*-]*[\p{L}\p{N}])?$/u;
/** The whole square, and what stands beside it. */
const [SIDE, BESIDE, DOT] = [480, 28, 14];
const FILLS: readonly Color[] = ['#e3eefb', '#f3f7fc', '#fafbfd', '#f3f7fc'];

type Style = { readonly look: SketchLook; readonly size: number | undefined };
function styleIn(text: string): Style {
  const words = new Map(
    text.split(',').map((part) => {
      const [name = '', ...rest] = part.split(':');
      return [name.trim().toLowerCase(), rest.join(':').trim()] as const;
    }),
  );
  const [radius, width] = ['radius', 'stroke-width'].map((name) =>
    Number.parseFloat(words.get(name) ?? ''),
  );
  const [fill, stroke] = ['color', 'stroke-color'].map((name) => colorIn(words.get(name)));
  return {
    look: {
      ...(fill === undefined ? {} : { fill, stroke: fill }),
      ...(stroke === undefined ? {} : { stroke }),
      ...(width !== undefined && width >= 0 ? { strokeWidth: width } : {}),
    },
    size: radius !== undefined && radius > 0 ? radius * 2 : undefined,
  };
}

const ONWARD = ' ⟶';
const partKey = (number: number): string => `quadrant ${String(number)}`;
const shareOf = (value: number): string =>
  String(Math.round(Math.min(1, Math.max(0, value)) * 100) / 100);
/** How far to the right and up a point stands on the square, from 0 to 1. */
function placeIn(point: Shape, side: Side): { x: string; y: string } | undefined {
  const [left, right] = [side.named(partKey(3)), side.named(partKey(1))].map(
    (one) => one && side.boxOf(one),
  );
  if (left === undefined || right === undefined) return undefined;
  const { x, y } = middleOf(side.boxOf(point));
  const [wide, high] = [right.x + right.width - left.x, left.y + left.height - right.y];
  return { x: shareOf((x - left.x) / wide), y: shareOf((left.y + left.height - y) / high) };
}

const word = quotedWords(PLAIN);
export const QUADRANT_CHART: Kind = {
  header: /^quadrantChart\b/iu,
  tell(text, home) {
    const { head, lines, wrong } = linesOf(text, /^quadrantChart\b/iu);
    const sheet = sheetFor(home);
    const { draw, things } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const labels = new Map<string, string>();
    const styles = new Map<string, Style>();
    const points: {
      at: number;
      key: string;
      label: string;
      x: number;
      y: number;
      style: Style;
      worn: string;
    }[] = [];
    const nameOf = counted();
    lines.forEach((line) => {
      const title = foundIn(line, TITLE);
      if (title !== undefined) {
        labels.set('title', labelOf(title.words['label'] ?? ''));
        says.push({ id: 'title', at: line.at, words: { label: title.at('label') } });
        return;
      }
      const axis = foundIn(line, AXIS);
      if (axis !== undefined) {
        const sides = ['start', 'end'] as const;
        const own = sides.flatMap((side): Statement[] => {
          const label = labelOf(axis.words[side] ?? '');
          if (label === '') return [];
          const id = `${axis.words['axis']?.toLowerCase() ?? ''} ${side}`;
          // One that goes on to nothing shows that it does
          const { way, end = '' } = axis.words;
          const isAlone = side === 'start' && way !== undefined && end === '';
          labels.set(id, isAlone ? `${label}${ONWARD}` : label);
          return [
            {
              id,
              at: axis.at(side),
              words: { label: axis.at(side) },
              stays: side === 'start' ? '" "' : '',
            },
          ];
        });
        if (own.length === 0 && axis.words['start'] === undefined) throw wrong(line);
        says.push(...own);
        return;
      }
      const part = foundIn(line, QUADRANT);
      if (part !== undefined) {
        const id = `quadrant ${part.words['number'] ?? ''}`;
        labels.set(id, labelOf(part.words['label'] ?? ''));
        says.push({ id, at: line.at, words: { label: part.at('label') } });
        return;
      }
      const worn = foundIn(line, CLASS)?.words;
      if (worn !== undefined) {
        styles.set(worn['name'] ?? '', styleIn(worn['style'] ?? ''));
        says.push({ at: line.at });
        return;
      }
      const point = foundIn(line, POINT);
      if (point === undefined) throw wrong(line);
      const { words, at } = point;
      const label = labelOf(words['label'] ?? '');
      points.push({
        at: says.length,
        key: nameOf(`point ${label}`),
        label,
        x: Number(words['x']),
        y: Number(words['y']),
        style: styleIn(words['style'] ?? ''),
        worn: words['worn'] ?? '',
      });
      says.push({
        at: line.at,
        isNode: true,
        words: { label: at('label'), x: at('x'), y: at('y') },
      });
    });

    const left = labels.has('y start') || labels.has('y end') ? BESIDE : 0;
    const { top, shape } = titled(sheet, labels.get('title'), left * 2 + SIDE);
    const half = SIDE / 2;
    const ids = new Map<string, string>(shape === undefined ? [] : [['title', shape.id]]);
    [
      [half, 0],
      [0, 0],
      [0, half],
      [half, half],
    ].forEach(([x = 0, y = 0], i) => {
      const key = partKey(i + 1);
      const box = { x: left + x, y: top + y, width: half, height: half };
      const drawn = draw(key, 'rectangle', box, labels.get(key) ?? '', {
        look: { fill: FILLS[i], stroke: '#b9c6d8' },
        // Where points stand, they would cover a text in the middle
        text: { bold: true, valign: points.length === 0 ? 'middle' : 'top', color: '#44546a' },
      });
      ids.set(key, drawn.id);
    });
    const beside = (key: string, x: number, y: number, isLeft: boolean): void => {
      const label = labels.get(key);
      if (label === undefined) return;
      const box = isLeft
        ? { x, y, width: BESIDE, height: half }
        : { x, y, width: half, height: BESIDE };
      const look = { align: 'center', valign: 'middle', sideways: isLeft } as const;
      ids.set(key, draw(key, 'text', box, label, { look: NO_LOOK, text: look }).id);
    };
    beside('x start', left, top + SIDE, false);
    beside('x end', left + half, top + SIDE, false);
    beside('y start', 0, top + half, true);
    beside('y end', 0, top, true);
    points.forEach(({ at, key, label, x, y, style, worn }) => {
      const own = styles.get(worn);
      const size = style.size ?? own?.size ?? DOT;
      const box = {
        x: left + x * SIDE - size / 2,
        y: top + (1 - y) * SIDE - size / 2,
        width: size,
        height: size,
      };
      const drawn = draw(key, 'ellipse', box, label, {
        look: { fill: '#1f5fbf', stroke: '#1f5fbf', ...own?.look, ...style.look },
        text: { beside: { x: 0, y: 1 }, valign: 'top', wraps: false },
      });
      const said = says[at];
      if (said !== undefined) says[at] = { ...said, id: drawn.id };
    });
    return { things, says: drawnAs(says, ids) };
  },
  valuesOf(thing, side) {
    const label = { label: labelIn(thing) };
    return thing.kind === 'shape' && thing.shape === 'ellipse'
      ? { ...label, ...placeIn(thing, side) }
      : label;
  },
  write: (field, value, old) => {
    if (field !== 'label') return value;
    const said = value.replace(ONWARD, '');
    return said === '' ? undefined : word(field, said, old);
  },
  anew({ thing, label, side }) {
    if (thing.kind !== 'shape' || thing.shape !== 'ellipse') return undefined;
    const place = placeIn(thing, side);
    return place && `${PLAIN.test(label) ? label : quoted(label)}: [${place.x}, ${place.y}]`;
  },
  // A part without a name can get one
  rows: (was, now) =>
    [1, 2, 3, 4].flatMap((number): Row[] => {
      const [old, own] = [was.named(partKey(number)), now.named(partKey(number))];
      if (old === undefined || own === undefined || labelIn(old) !== '') return [];
      const label = labelIn(own);
      const raw = `quadrant-${String(number)} ${PLAIN.test(label) ? label : quoted(label)}`;
      return label === '' ? [] : [{ id: own.id, values: {}, raw }];
    }),
  isPlotted: true,
};
