/** Event models: `tf 01 cmd AddItem`. What happens stands from left to right, in a lane for each kind of thing. */
import { TEXT_LOOK, type Shape, type Thing } from '../model';
import { COLUMN, columnOn, GAP, headHigh, PAD } from './board';
import type { Kind, Statement } from './kind';
import { manyOf, tokensOf, type Token } from './scan';
import { highFor, NO_LOOK, sheetFor } from './sheet';
import { labelIn, middleOf, type Side } from './side';

const RULES = {
  skipSpace: /\s+/u,
  skipComment: /%%[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\//u,
  skipTitle: /(?:title[^\S\n]|acc(?:Title|Descr)\s*:)[^\n]*|accDescr\s*\{[^}]*\}/u,
  block: /\{[^\S\n]*\n(?:[\s\S]*?\n)?\}(?!\S)/u,
  inline: /\{[^\n]*\}|"[^\n]*"|'[^\n]*'/u,
  type: /`\s*\w+\s*`/u,
  ref: /\[\[\s*\w+\s*\]\]/u,
  source: /->>\s*\d{1,3}(?!\w)/u,
  frame: /(?:tf|timeframe|rf|resetframe)(?!\w)/u,
  kind: /(?:ui|pcr|processor|cmd|command|rmo|readmodel|evt|event)(?!\w)/u,
  gwt: /(?:given|when|then)(?!\w)/u,
  other: /(?:entity|data|note|gwt)(?!\w)/u,
  number: /\d{1,3}(?!\w)/u,
  name: /[A-Za-z_]\w*(?:\s*\.\s*[A-Za-z_]\w*)*/u,
};
type Band = 'ui' | 'cmd' | 'evt';
const LANES: Readonly<Record<Band, { readonly label: string; readonly short: string }>> = {
  ui: { label: 'UI/Automation', short: 'UI/A' },
  cmd: { label: 'Command/Read Model', short: 'C/RM' },
  evt: { label: 'Events', short: 'Stream' },
};
const BANDS: readonly Band[] = ['ui', 'cmd', 'evt'];
const LOOKS = {
  ui: { band: 'ui', fill: '#ffffff', stroke: '#64748b' },
  pcr: { band: 'ui', fill: '#e6defa', stroke: '#6b3fc4' },
  cmd: { band: 'cmd', fill: '#d6e8fb', stroke: '#1f5fbf' },
  rmo: { band: 'cmd', fill: '#d8f0dc', stroke: '#1e7a3c' },
  evt: { band: 'evt', fill: '#fdeccf', stroke: '#b45f06' },
} as const;
const LONG: Readonly<Record<string, keyof typeof LOOKS>> = {
  processor: 'pcr',
  command: 'cmd',
  readmodel: 'rmo',
  event: 'evt',
};
const isShort = (word: string): word is keyof typeof LOOKS => word in LOOKS;
const lookFor = (word: string) => LOOKS[isShort(word) ? word : (LONG[word] ?? 'ui')];

type Frame = {
  readonly at: number;
  readonly id: string;
  readonly isReset: boolean;
  readonly word: string;
  /** `Inventory` in `Inventory.ItemAdded`: such things have a lane of their own. */
  readonly space: string;
  readonly label: string;
  readonly sources: readonly string[];
  readonly data: string | undefined;
};
const innerOf = (said: string): string => {
  const lines = said.slice(1, -1).split('\n');
  const own = lines.filter((line) => line.trim() !== '');
  const least = Math.min(...own.map((line) => line.length - line.trimStart().length));
  return own.length === 0 ? '' : own.map((line) => line.slice(least).trimEnd()).join('\n');
};
const DATA_TEXT = { size: 10, color: '#5b6776', align: 'left', valign: 'top' } as const;
const LANE_HEAD = 28;

const laneAt = (shape: Shape, side: Side): string | undefined => {
  const { y } = middleOf(side.boxOf(shape));
  const lanes = side.things.flatMap((one) => {
    if (one.kind !== 'shape' || one.told?.key?.startsWith('lane ') !== true) return [];
    const box = side.boxOf(one);
    return [{ key: one.told.key, far: Math.abs(middleOf(box).y - y) - box.height / 2 }];
  });
  return lanes.toSorted((a, b) => a.far - b.far)[0]?.key;
};
/** `Add an item` cannot be a name there. `AddAnItem` can. */
const nameFor = (label: string): string =>
  label
    .split(/[^a-z\d_]+/iu)
    .filter((part) => part !== '')
    .map((part, i) => (i === 0 ? part : `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`))
    .join('')
    .replace(/^\d+/u, '');
/** What it is called, and the word for its lane. */
function saidOf(shape: Shape, side: Side): { band: string; name: string } {
  const [, band = 'cmd', space = ''] = laneAt(shape, side)?.split(' ') ?? [];
  const own = nameFor(labelIn(shape));
  return { band, name: own === '' || space === '' ? own : `${space}.${own}` };
}
const NUMBER = /^frame (?<number>\d+)$/u;

const numbered = ({ at, said }: Token) => [{ at, name: said }];

export const EVENT_MODEL: Kind = {
  header: /^eventmodeling(?!\S)/u,
  tell(text, home) {
    const { head, peek, take, need, wrong } = tokensOf(text, /^eventmodeling/u, RULES);
    const says: Statement[] = [{ at: head }];
    const frames: Frame[] = [];
    const blocks = new Map<string, string>();
    const frameOn = (word: Token): void => {
      const [number, kind, name] = [need('number'), need('kind'), need('name')];
      if (frames.some(({ id }) => id === number.said)) throw wrong();
      const sources = manyOf(() => take('source'));
      const [ref, type, inline] = [take('ref'), take('type'), take('inline')];
      const last = inline ?? type ?? ref ?? sources.at(-1) ?? name;
      const parts = name.said.replaceAll(/\s/gu, '').split('.');
      const isPair = parts.length === 2;
      frames.push({
        at: says.length,
        id: number.said,
        isReset: word.said.startsWith('r'),
        word: kind.said,
        space: isPair ? (parts[0] ?? '') : '',
        label: isPair ? (parts[1] ?? '') : parts.join('.'),
        sources: sources.map(({ said }) => said.replace(/^->>\s*/u, '')),
        // The name of a block, until all blocks are read
        data: ref === undefined ? inline && innerOf(inline.said) : ref.said,
      });
      says.push({
        at: [word.at[0], last.at[1]],
        name: number.said,
        isNode: true,
        words: { kind: kind.at, called: name.at },
        refs: sources.map(({ said, at }) => ({ at, name: said.replace(/^->>\s*/u, '') })),
      });
    };
    const otherOn = (word: Token): void => {
      if (word.said === 'entity') {
        says.push({ at: [word.at[0], need('name').at[1]] });
        return;
      }
      if (word.said === 'data') {
        const name = need('name');
        take('type');
        const block = need('block');
        if (!blocks.has(name.said)) blocks.set(name.said, innerOf(block.said));
        says.push({ at: [word.at[0], block.at[1]] });
        return;
      }
      const number = need('number');
      if (word.said === 'note') {
        take('type');
        const block = need('block');
        says.push({ at: [word.at[0], block.at[1]], refs: numbered(number), least: 1 });
        return;
      }
      const steps = manyOf(() => {
        const step = take('gwt') ?? take('kind');
        return step?.said === undefined || step.kind === 'gwt' ? step : need('name');
      });
      const last = steps.at(-1);
      if (last === undefined) throw wrong();
      says.push({ at: [word.at[0], last.at[1]], refs: numbered(number), least: 1 });
    };
    manyOf(() => {
      const [frame, other] = [take('frame'), take('other')];
      if (frame !== undefined) frameOn(frame);
      else if (other !== undefined) otherOn(other);
      return frame ?? other;
    });
    if (peek() !== undefined) throw wrong();

    const sheet = sheetFor(home);
    const { draw, join, things, measure } = sheet;
    if (frames.length === 0) return { things, says };
    const laneOf = ({ word, space }: Frame): string => `lane ${lookFor(word).band} ${space}`.trim();
    const keys = new Set(frames.map(laneOf));
    const lanes = BANDS.flatMap((band) => {
      const own = [...keys].filter((key) => key.split(' ')[1] === band);
      return own.toSorted((a, b) => Number(b === `lane ${band}`) - Number(a === `lane ${band}`));
    });
    const dataOf = ({ data }: Frame): string =>
      data?.startsWith('[[') === true ? (blocks.get(data.slice(2, -2).trim()) ?? '') : (data ?? '');
    const sizeOf = (frame: Frame) => {
      const [name, data] = [frame.label, dataOf(frame)];
      const look = { ...TEXT_LOOK, ...DATA_TEXT };
      const wide = Math.max(
        measure(name, { ...TEXT_LOOK, bold: true }) + 24,
        ...data.split('\n').map((line) => measure(line, look) + 20),
      );
      const width = Math.ceil(Math.min(Math.max(COLUMN - 50, wide), 260));
      const top = data === '' ? 44 : headHigh(sheet, name, width);
      const height = data === '' ? 44 : top + highFor(measure, data, width - 16, DATA_TEXT) + 8;
      return { data, width, top, height };
    };
    const sizes = new Map(frames.map((frame) => [frame, sizeOf(frame)]));
    /** Each one begins behind the one before it, and behind the end of the last one in its lane. */
    const ends = new Map<string, number>();
    let [left, end] = [-Infinity, -Infinity];
    const lefts = frames.map((frame) => {
      const [lane, width] = [laneOf(frame), sizes.get(frame)?.width ?? 0];
      // Its middle is behind the end of the one before it, so that a line gets there with one turn
      const beside = end + GAP * 3 - width / 2;
      left = Math.max(left + GAP * 3, beside, (ends.get(lane) ?? -GAP * 3) + GAP * 3, 0);
      end = left + width;
      ends.set(lane, end);
      return left;
    });
    const width = Math.max(...ends.values()) + 2 * PAD;
    const tops = new Map<string, number>();
    const shapes = new Map<string, Shape>();
    const lanesOn = new Map<string, Shape>();
    lanes.reduce((y, key) => {
      const [, band = 'ui', space = ''] = key.split(' ');
      const { label, short } = LANES[BANDS.find((one) => one === band) ?? 'ui'];
      const highs = frames.map((one) => (laneOf(one) === key ? (sizes.get(one)?.height ?? 0) : 0));
      const height = LANE_HEAD + Math.max(...highs) + 2 * PAD + GAP;
      const box = { x: 0, y, width, height };
      const lane = columnOn(sheet, key, box, space === '' ? label : `${short}: ${space}`, {
        head: LANE_HEAD,
        look: { fill: '#e8edf4', stroke: '#b9c6d8' },
        body: '#fbfcfe',
        text: { align: 'left', inset: { top: 0, right: 8, bottom: 0, left: 8 } },
      });
      lanesOn.set(key, lane);
      tops.set(key, y + LANE_HEAD + PAD);
      return y + height;
    }, 0);
    frames.forEach((frame, i) => {
      const [lane, size] = [laneOf(frame), sizes.get(frame)];
      if (size === undefined) return;
      const { fill, stroke } = lookFor(frame.word);
      const box = { x: PAD + (lefts[i] ?? 0), y: (tops.get(lane) ?? 0) + GAP / 2, ...size };
      const { x, y, height } = box;
      const parent = lanesOn.get(lane);
      const shape = draw(
        `frame ${frame.id}`,
        'rectangle',
        { x, y, width: size.width, height },
        frame.label,
        {
          look: { fill, stroke },
          parent,
          text: {
            bold: true,
            ...(size.data === ''
              ? { valign: 'middle' }
              : { valign: 'top', inset: { top: 8, right: 8, bottom: 0, left: 8 } }),
          },
        },
      );
      shapes.set(frame.id, shape);
      const said = says[frame.at];
      if (said !== undefined) says[frame.at] = { ...said, id: shape.id };
      if (size.data === '') return;
      const inner = { x, y: y + size.top, width: size.width, height: height - size.top };
      draw(`data of frame ${frame.id}`, 'text', inner, size.data, {
        look: NO_LOOK,
        parent: shape,
        text: { ...DATA_TEXT, inset: { top: 0, right: 8, bottom: 4, left: 8 } },
      });
    });
    frames.forEach((frame, i) => {
      const own = laneOf(frame);
      const before = frames.slice(0, i).findLast((one) => laneOf(one) !== own);
      const said = frames.filter(({ id }, j) => j <= i && frame.sources.includes(id));
      const guessed = frame.isReset || before === undefined ? [] : [before];
      const [to, sources] = [shapes.get(frame.id), frame.sources.length > 0 ? said : guessed];
      sources.forEach(({ id }) => {
        const from = shapes.get(id);
        if (from !== undefined && to !== undefined) join(`way ${id} ${frame.id}`, from, to, '');
      });
    });
    return { things, says };
  },
  valuesOf(thing, side) {
    if (thing.kind !== 'shape') return {};
    const { band, name } = saidOf(thing, side);
    return { kind: band, called: name };
  },
  write(field, value, old) {
    if (field === 'called') return value === '' ? undefined : value;
    if (lookFor(old).band === value) return undefined;
    return old.length > 3 ? { cmd: 'command', evt: 'event' }[value] : value;
  },
  order: (thing, side) => (thing.kind === 'shape' ? side.boxOf(thing).x : 0),
  anew({ thing, name, side }) {
    if (thing.kind !== 'shape' || thing.container || thing.shape === 'text') return undefined;
    const said = saidOf(thing, side);
    const numbers = side.things.map((one: Thing) =>
      Number(NUMBER.exec(one.told?.key ?? '')?.groups?.['number'] ?? 0),
    );
    // Those that are new at the same time are called n1, n2 and so on
    const number = Math.max(...numbers) + Number(name.slice(1));
    if (said.name === '' || number > 999) return undefined;
    return `tf ${String(number).padStart(2, '0')} ${said.band} ${said.name}`;
  },
  fits: () => false,
  isName: () => false,
  isPlotted: true,
};
