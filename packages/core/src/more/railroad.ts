/** Railroad diagrams: each rule of a grammar as a track that goes from left to right through all that it allows. */
import type { Point } from '../canvas/geometry';
import { TEXT_LOOK } from '../model';
import { GAP } from './board';
import type { Kind, Statement } from './kind';
import { counted } from './lines';
import { grammarIn, HEADER, type Field, type Leaf, type Track } from './railroadText';
import { NO_LOOK, sheetFor, titled, type Sheet } from './sheet';
import { labelIn } from './side';
import { shows, titleSaid, unquoted } from './titles';

const [HIGH, BETWEEN, SIDE, LOOP] = [30, 22, 22, 14];
/** Only spaces would not be seen. */
const shownFor = (label: string): string =>
  /^\s+$/u.test(label) ? '␣'.repeat(label.length) : label;
const saidFor = (label: string): string => (/^␣+$/u.test(label) ? ' '.repeat(label.length) : label);

/** How far it goes to the right, and above and below the line that it lies on. */
type Size = { readonly width: number; readonly up: number; readonly down: number };
function sizeOf(track: Track, sheet: Sheet): Size {
  const inner = (one: Track): Size => sizeOf(one, sheet);
  if (track.kind === 'leaf') {
    const wide = sheet.measure(shownFor(track.label), TEXT_LOOK) + 24;
    return { width: Math.ceil(Math.max(36, wide)), up: HIGH / 2, down: HIGH / 2 };
  }
  if (track.kind === 'row') {
    const all = track.items.map(inner);
    return {
      width: all.reduce((sum, { width }) => sum + width + BETWEEN, -BETWEEN),
      up: Math.max(...all.map(({ up }) => up)),
      down: Math.max(...all.map(({ down }) => down)),
    };
  }
  if (track.kind === 'choice') {
    const all = track.items.map(inner);
    const [first] = all;
    return {
      width: Math.max(...all.map(({ width }) => width)) + 2 * SIDE,
      up: first?.up ?? 0,
      down: all.reduce((sum, { up, down }) => sum + up + down + GAP, -(first?.up ?? 0) - GAP),
    };
  }
  const { width, up, down } = inner(track.item);
  const [hasWay, hasLoop] = [track.kind === 'maybe' || track.isAny, track.kind === 'many'];
  const label = track.kind === 'many' && track.label !== '' ? 16 : 0;
  return {
    width: width + 2 * SIDE,
    up: up + (hasWay ? LOOP : 0),
    down: down + (hasLoop ? LOOP + label : 0),
  };
}
type Way = { readonly points: readonly Point[]; readonly isBack: boolean };
type Placed = { readonly leaf: Leaf; readonly at: Point; readonly width: number };
type Said = { readonly label: string; readonly at: Point; readonly width: number };
type Drawn = { readonly ways: Way[]; readonly leaves: Placed[]; readonly labels: Said[] };
/** Where all of a track lies, from the point where the line comes to it. */
function layTrack(track: Track, at: Point, sheet: Sheet, drawn: Drawn): void {
  const { x, y } = at;
  const { width } = sizeOf(track, sheet);
  if (track.kind === 'leaf') {
    drawn.leaves.push({ leaf: track, at, width });
    return;
  }
  if (track.kind === 'row') {
    let left = x;
    track.items.forEach((item) => {
      layTrack(item, { x: left, y }, sheet, drawn);
      left += sizeOf(item, sheet).width + BETWEEN;
    });
    return;
  }
  /** From the line and back to it, on another height. */
  const around = (high: number, isBack: boolean): void => {
    const [a, b] = [x + SIDE / 2, x + width - SIDE / 2];
    const points = [
      { x: a, y },
      { x: a, y: high },
      { x: b, y: high },
      { x: b, y },
    ];
    drawn.ways.push({ points, isBack });
  };
  if (track.kind === 'choice') {
    let below = y;
    track.items.forEach((item, i) => {
      const { width: own, up, down } = sizeOf(item, sheet);
      if (i > 0) {
        below += up;
        around(below, false);
      }
      layTrack(item, { x: x + (width - own) / 2, y: below }, sheet, drawn);
      below += down + GAP;
    });
    return;
  }
  const { up, down, width: own } = sizeOf(track.item, sheet);
  if (track.kind === 'maybe' || track.isAny) around(y - up - LOOP + 4, false);
  if (track.kind === 'many') {
    around(y + down + LOOP - 4, true);
    if (track.label !== '')
      drawn.labels.push({ label: track.label, at: { x, y: y + down + LOOP - 2 }, width });
  }
  layTrack(track.item, { x: x + (width - own) / 2, y }, sheet, drawn);
}

const LOOKS = {
  terminal: { fill: '#d8f0dc', stroke: '#1e7a3c' },
  name: { fill: '#d6e8fb', stroke: '#1f5fbf' },
  special: { fill: '#ffffff', stroke: '#64748b', dash: [4, 3] },
} as const;
const LINE = { stroke: '#64748b' } as const;
const WORDS =
  /^(?:title.*|sequence|choice|optional|zeroOrMore|oneOrMore|terminal|nonterminal|special)$/u;

export const RAILROAD: Kind = {
  header: HEADER,
  tell(text, home) {
    const way = /^\s*railroad-(?<way>ebnf|abnf|peg)/mu.exec(text)?.groups?.['way'];
    const { head, title, rules } = grammarIn(text, way);
    const sheet = sheetFor(home);
    const { draw, rule, things } = sheet;
    const says: Statement[] = [{ at: head }];
    if (title !== undefined) {
      const { said, at } = title;
      const first = at[0] + said.length - said.slice(5).trimStart().length;
      says.push({ at, words: { title: [first, at[0] + said.trimEnd().length] } });
    }
    const wide = Math.max(0, ...rules.map(({ track }) => sizeOf(track, sheet).width + 2 * SIDE));
    const label = title === undefined ? undefined : unquoted(title.said.slice(5).trim());
    const { top, shape } = titled(sheet, label, wide);
    if (shape !== undefined) shows(says, 1, shape.id);
    const nameOf = counted();
    let y = top;
    rules.forEach(({ name, track }) => {
      const key = nameOf(name.said);
      const { width, up, down } = sizeOf(track, sheet);
      const heading = draw(
        `rule ${key}`,
        'text',
        { x: 0, y, width: Math.max(80, wide), height: 22 },
        name.said,
        { look: NO_LOOK, text: { bold: true, align: 'left', valign: 'middle', wraps: false } },
      );
      says.push({ id: heading.id, at: name.at, words: { name: name.at } });
      const middle = y + 22 + GAP + up;
      const end = 2 * SIDE + width;
      const drawn: Drawn = { ways: [], leaves: [], labels: [] };
      layTrack(track, { x: SIDE, y: middle }, sheet, drawn);
      const line = [
        { x: 0, y: middle },
        { x: end, y: middle },
      ];
      rule(`track of ${key}`, line, LINE);
      drawn.ways.forEach(({ points, isBack }, i) => {
        const made = rule(`way ${String(i)} of ${key}`, points, LINE, true);
        // A way back goes from the right to the left
        const start = { head: 'classic', size: 5, filled: true };
        if (isBack) things[things.length - 1] = { ...made, start };
      });
      [0, end].forEach((x, i) => {
        const box = { x: x - 4, y: middle - 4, width: 8, height: 8 };
        draw(`${i === 0 ? 'start' : 'end'} of ${key}`, 'ellipse', box, '', {
          look: { fill: '#64748b', stroke: '#64748b' },
        });
      });
      drawn.labels.forEach(({ label: times, at, width: own }, i) => {
        const box = { ...at, width: own, height: 16 };
        draw(`times ${String(i)} of ${key}`, 'text', box, times, {
          look: NO_LOOK,
          text: { size: 10, color: '#64748b', align: 'center', valign: 'middle' },
        });
      });
      const texts = counted();
      drawn.leaves.forEach(({ leaf, at, width: own }) => {
        const part = `${texts(leaf.label)} in ${key}`;
        const box = { x: at.x, y: at.y - HIGH / 2, width: own, height: HIGH };
        const made = draw(part, 'rectangle', box, shownFor(leaf.label), {
          look: LOOKS[leaf.form],
          rounded: leaf.form === 'terminal',
        });
        const { at: place, field } = leaf;
        const words = field === undefined ? {} : { [field]: place };
        // Without it the rule could not be read
        says.push({ id: made.id, at: place, words, stays: text.slice(...place) });
      });
      y = middle + down + 3 * GAP;
    });
    return { things, says: says.toSorted((a, b) => a.at[0] - b.at[0]) };
  },
  valuesOf(thing) {
    const label = saidFor(labelIn(thing));
    const fields: readonly Field[] = ['text', 'raw', 'name', 'dashed', 'sign'];
    return { title: label, ...Object.fromEntries(fields.map((field) => [field, label])) };
  },
  write(field, value, old) {
    if (field === 'title') return titleSaid(value);
    if (value === '') return undefined;
    if (field === 'text')
      return `"${value.replaceAll(/["\\]/gu, String.raw`\$&`).replaceAll('\n', String.raw`\n`)}"`;
    if (field === 'raw') return /["\n]/u.test(value) ? undefined : `"${value}"`;
    if (field === 'dashed') return /[?;\n]/u.test(value) ? undefined : `? ${value} ?`;
    if (field === 'sign')
      return /^%[xdb][\dA-F]+(?:[-.][\dA-F]+)*$/iu.test(value) ? value : undefined;
    // ABNF knows no `_`
    const isName = /^[a-z][a-z\d-]*$/iu.test(value) || (/_/u.test(old) && /^\w+$/u.test(value));
    return isName && !WORDS.test(value) ? value : undefined;
  },
  isPlotted: true,
};
