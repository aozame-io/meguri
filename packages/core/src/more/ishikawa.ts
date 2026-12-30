/** Fishbone diagrams: an effect, its causes as bones, and the causes of these beside them. */
import { TEXT_LOOK, type Shape } from '../model';
import { labelOf } from '../written/words';
import type { Kind, Statement } from './kind';
import { linesOf } from './lines';
import { colorsAt, NO_LOOK, sheetFor } from './sheet';
import { middleOf, type Side } from './side';
import { shows, titleSaid } from './titles';

const [ROW, STEP, HEAD, GAP] = [24, 16, 34, 40];
/** The number of a cause, and those of what it belongs to, the nearest first. */
const KEY = /^cause (?<own>\d+)(?: in (?<outer>[\d ]+))?$/u;

type Cause = {
  readonly at: number;
  readonly label: string;
  readonly indent: number;
  readonly outer: readonly number[];
  readonly inner: Cause[];
};
const keyOf = ({ at, outer }: Cause): string =>
  `cause ${String(at)}${outer.length === 0 ? '' : ` in ${outer.join(' ')}`}`;
const causesOn = ({ things }: Side): { number: string; shape: Shape }[] =>
  things.flatMap((one) => {
    const number =
      one.kind === 'shape' ? KEY.exec(one.told?.key ?? '')?.groups?.['own'] : undefined;
    return one.kind !== 'shape' || number === undefined ? [] : [{ number, shape: one }];
  });
const rowsIn = (cause: Cause): number => cause.inner.reduce((sum, one) => sum + rowsIn(one), 1);

export const ISHIKAWA: Kind = {
  header: /^ishikawa(?:-beta)?\b/iu,
  tell(text, home) {
    const { head, lines } = linesOf(text, /^ishikawa(?:-beta)?\b/iu);
    const sheet = sheetFor(home);
    const { draw, rule, things, measure } = sheet;
    const says: Statement[] = [{ at: head.at }];
    const [effect, ...rest] = lines;
    if (effect === undefined) return { things, says };
    const bones: Cause[] = [];
    const above: Cause[] = [];
    const first = rest[0]?.indent ?? 0;
    says.push({ at: effect.at, words: { label: effect.at }, stays: effect.said });
    rest.forEach((line) => {
      const indent = Math.max(first, line.indent ?? 0);
      const outer = above.findLast((one) => one.indent < indent);
      above.splice(outer === undefined ? 0 : above.indexOf(outer) + 1);
      const cause = {
        at: says.length,
        label: labelOf(line.said),
        indent,
        outer: outer === undefined ? [] : [outer.at, ...outer.outer],
        inner: [],
      };
      (outer?.inner ?? bones).push(cause);
      above.push(cause);
      says.push({ at: line.at, isNode: true, words: { label: line.at } });
    });
    const wideOf = ({ label, inner }: Cause): number =>
      Math.max(
        Math.ceil(measure(label, { ...TEXT_LOOK, bold: true })) + 16,
        ...inner.map((one) => wideOf(one) + STEP),
      );
    /** Two bones, one above the spine and one below it. */
    const pairs = Array.from({ length: Math.ceil(bones.length / 2) }, (_, i) =>
      bones.slice(2 * i, 2 * i + 2),
    );
    const highOf = (side: number): number =>
      Math.max(
        0,
        ...pairs.map((pair) =>
          pair[side] === undefined ? 0 : (rowsIn(pair[side]) - 1) * ROW + HEAD + GAP,
        ),
      );
    const spine = highOf(0);
    let x = 0;
    /** `reach` is where the bone passes at that height, for those that lie on it. */
    const lay = (
      { inner }: Cause,
      left: number,
      top: number,
      parent: string,
      reach?: (y: number) => number,
    ): number =>
      inner.reduce((y, one) => {
        const width = Math.ceil(measure(one.label, TEXT_LOOK)) + 8;
        const box = { x: left, y, width, height: ROW };
        const drawn = draw(keyOf(one), 'text', box, one.label, {
          look: NO_LOOK,
          text: { align: 'left', valign: 'middle', wraps: false },
        });
        shows(says, one.at, drawn.id, parent);
        rule(
          `bone of ${keyOf(one)}`,
          [
            { x: reach === undefined ? left - 12 : left + width, y: y + ROW / 2 },
            { x: reach?.(y + ROW / 2) ?? left, y: y + ROW / 2 },
          ],
          { stroke: '#7b8794' },
        );
        const next = y + ROW;
        const end = lay(one, left + STEP, next, drawn.id);
        const last = one.inner.at(-1);
        if (last !== undefined) {
          const low = end - rowsIn(last) * ROW + ROW / 2;
          rule(
            `side of ${keyOf(one)}`,
            [
              { x: left + 4, y: next - 3 },
              { x: left + 4, y: low },
            ],
            { stroke: '#7b8794' },
          );
        }
        return end;
      }, top);
    pairs.forEach((pair) => {
      const wide = Math.max(...pair.map(wideOf)) + 24;
      const tall = Math.max(...pair.map((one) => (rowsIn(one) - 1) * ROW + HEAD + GAP));
      const slant = Math.min(90, tall * 0.4);
      const widths = pair.map(
        (one) => Math.ceil(measure(one.label, { ...TEXT_LOOK, bold: true })) + 24,
      );
      const middle = x + Math.max(wide + 10, ...widths.map((width) => width / 2));
      const joint = middle + slant;
      pair.forEach((bone, side) => {
        const { fill, stroke } = colorsAt(bones.indexOf(bone));
        const isAbove = side === 0;
        const high = highOf(side);
        const width = widths[side] ?? 0;
        const top = isAbove ? spine - high : spine + high - HEAD;
        rule(
          `bone of ${keyOf(bone)}`,
          [
            { x: middle, y: isAbove ? top + HEAD : top },
            { x: joint, y: spine },
          ],
          { stroke, strokeWidth: 2 },
        );
        const box = { x: middle - width / 2, y: top, width, height: HEAD - 6 };
        const drawn = draw(keyOf(bone), 'rectangle', box, bone.label, {
          look: { fill, stroke },
          text: { bold: true, wraps: false },
          rounded: true,
        });
        shows(says, bone.at, drawn.id);
        const end = isAbove ? top + HEAD : top;
        const reach = (y: number): number =>
          middle + ((y - end) / (spine - end)) * (joint - middle);
        const from = isAbove ? top + HEAD + 4 : top - 4 - (rowsIn(bone) - 1) * ROW;
        lay(bone, x, from, drawn.id, reach);
      });
      x = Math.max(joint, middle + Math.max(...widths) / 2) + 16;
    });
    const label = labelOf(effect.said);
    const width = Math.min(
      220,
      Math.ceil(measure(label, { ...TEXT_LOOK, size: 14, bold: true })) + 40,
    );
    const from = Math.min(0, x);
    const drawn = draw(
      'effect',
      'rectangle',
      { x: Math.max(x, 60), y: spine - 30, width, height: 60 },
      label,
      {
        look: { fill: '#1f3a5f', stroke: '#1f3a5f', color: '#ffffff' },
        text: { size: 14, bold: true },
        rounded: true,
      },
    );
    shows(says, 1, drawn.id);
    rule(
      'spine',
      [
        { x: from, y: spine },
        { x: Math.max(x, 60), y: spine },
      ],
      { stroke: '#1f3a5f', strokeWidth: 3 },
    );
    // What is written lies over the bones
    const isOver = ({ kind }: (typeof things)[number]): number => Number(kind !== 'line');
    return { things: things.toSorted((a, b) => isOver(a) - isOver(b)), says };
  },
  write: (_, value) => (value === '' ? undefined : titleSaid(value)),
  anew: ({ thing, label }) =>
    thing.kind === 'shape' && !thing.container && label !== '' ? titleSaid(label) : undefined,
  parentOf(thing, side) {
    const all = causesOn(side);
    const outer = KEY.exec(thing.told?.key ?? '')?.groups?.['outer']?.split(' ');
    const isKnown = all.some(({ shape }) => shape.id === thing.id);
    if (isKnown && side.named(thing.told?.key ?? '')?.id === thing.id)
      return (outer ?? []).flatMap(
        (one) => all.find(({ number }) => number === one)?.shape ?? [],
      )[0];
    // A new one belongs to what it stands beside
    const own = middleOf(side.boxOf(thing));
    const [near] = all
      .filter(({ shape }) => shape.id !== thing.id)
      .map(({ shape }) => {
        const { x, y } = middleOf(side.boxOf(shape));
        return { shape, far: Math.hypot(x - own.x, y - own.y) };
      })
      .toSorted((a, b) => a.far - b.far);
    return near !== undefined && near.far < 120 ? near.shape : undefined;
  },
  isIndented: true,
  isPlotted: true,
};
