/**
 * A page that is laid out step by step, as in a drag, looks as if it had been laid out as a whole after the last step.
 *
 *   lay out → move a shape → lay out from there    =    move the shape → lay out
 *
 * The expected scenes are those of `sceneOf` without a scene before, which takes nothing over.
 */
import { expect } from 'bun:test';

import { array, boolean, constantFrom, integer, nat, record } from 'fast-check';

import { svgText, tidy } from '../../packages/core/src/canvas/marks';
import { sceneOf, type Scene } from '../../packages/core/src/draw/scene';
import { guessed } from '../../packages/core/src/draw/text';
import { moved, ordered, removed, withText } from '../../packages/core/src/editor/edits';
import { placedAt } from '../../packages/core/src/editor/sizes';
import { newLine, newShape } from '../../packages/core/src/file/fresh';
import {
  endAt,
  newPage,
  type Line,
  type Page,
  type Shape,
  type Thing,
} from '../../packages/core/src/model';
import { thingId } from '../../packages/core/tests/ids';
import { oracle } from './oracle';

type Way = 'orthogonal' | 'around';
type Made = {
  /** Where each shape stands, and in which of the shapes before it. */
  shapes: {
    x: number;
    y: number;
    inside: number;
    folded: boolean;
    turned: boolean;
    clips: boolean;
  }[];
  /** An end is a shape, a line before it, or one of the two texts on one. */
  lines: { from: number; to: number; way: Way; jumps: boolean; says: boolean }[];
  steps: { does: Does; at: number; x: number; y: number }[];
};
const DOES = [
  'move',
  'size',
  'text',
  'data',
  'fold',
  'join',
  'front',
  'clip',
  'dark',
  'delete',
] as const;
type Does =
  | 'move'
  | 'size'
  | 'text'
  | 'data'
  | 'fold'
  | 'join'
  | 'front'
  | 'clip'
  | 'dark'
  | 'delete';

const inputs = record({
  shapes: array(
    record({
      x: integer({ min: 0, max: 40 }),
      y: integer({ min: 0, max: 40 }),
      inside: integer({ min: -6, max: 5 }),
      folded: constantFrom(false, false, false, true),
      turned: constantFrom(false, false, true),
      clips: boolean(),
    }),
    { minLength: 1, maxLength: 8 },
  ),
  lines: array(
    record({
      from: nat(20),
      to: nat(20),
      way: constantFrom<Way>('orthogonal', 'around'),
      jumps: boolean(),
      says: boolean(),
    }),
    { maxLength: 7 },
  ),
  steps: array(
    record({
      does: constantFrom<Does>('move', 'move', 'move', ...DOES),
      at: nat(20),
      x: integer({ min: -9, max: 9 }),
      y: integer({ min: -9, max: 9 }),
    }),
    { minLength: 1, maxLength: 8 },
  ),
});

function pageOf({ shapes, lines }: Made): Page {
  const page = newPage('One');
  const layer = page.things[0]?.id ?? '1';
  /**
   * The turned shapes and those in them. No line ends there: two ways would be as long but for the last digit, and
   * which of them is taken would be chance.
   */
  const slanted = new Set<string>();
  const things: Thing[] = shapes.map(({ x, y, inside, folded, turned, clips }, i): Shape => {
    const box = { x: x * 10, y: y * 10, width: 90, height: 50 };
    const parent = inside >= 0 && inside < i ? `s${String(inside)}` : layer;
    if (turned || slanted.has(parent)) slanted.add(`s${String(i)}`);
    return {
      ...newShape('rectangle', thingId(parent), box),
      id: thingId(`s${String(i)}`),
      text: [{ text: '%who% %id%' }],
      placeholders: true,
      collapsed: folded,
      clips,
      rotation: turned ? 30 : 0,
    };
  });
  lines.forEach(({ from, to, way, jumps, says }, i) => {
    const ends = things.map(({ id }) => id).filter((id) => !slanted.has(id));
    const end = (at: number) => endAt(thingId(ends[at % ends.length] ?? layer));
    const id = thingId(`l${String(i)}`);
    const line: Line = { ...newLine(thingId(layer), end(from), end(to), way), id };
    things.push(jumps ? { ...line, jump: { as: 'arc', size: 6 } } : line);
    if (!says) return;
    const box = { x: 0, y: 0, width: 40, height: 20 };
    (
      [
        ['t', 0],
        ['u', 0.5],
      ] as const
    ).forEach(([name, x]) => {
      things.push({
        ...newShape('rectangle', thingId(id), box),
        id: thingId(`${name}${String(i)}`),
        placed: { x, y: 0 },
      });
    });
  });
  return { ...page, things: [...page.things, ...things] };
}
const isStraight = (page: Page, { rotation, parent }: Shape): boolean => {
  const outer = page.things.find(({ id }) => id === parent);
  return rotation === 0 && (outer?.kind !== 'shape' || isStraight(page, outer));
};
const changed = (page: Page, id: string, change: (thing: Thing) => Thing): Page => ({
  ...page,
  things: page.things.map((thing) => (thing.id === id ? change(thing) : thing)),
});
function after(page: Page, { does, at, x, y }: Made['steps'][number]): Page {
  const drawn = page.things.filter(({ kind }) => kind !== 'layer');
  const thing = drawn[at % Math.max(1, drawn.length)];
  if (thing === undefined) return page;
  const { id } = thing;
  switch (does) {
    case 'move': {
      return moved(page, [id], { x: x * 10, y: y * 10 });
    }
    case 'size': {
      const box = { x: x * 10, y: y * 10, width: 60 + x, height: 60 + y };
      return thing.kind === 'shape' ? placedAt(page, new Map([[id, box]])) : page;
    }
    case 'text': {
      return withText(page, id, [{ text: `now ${String(x)}` }]);
    }
    case 'data': {
      return changed(page, id, (one) => ({ ...one, data: [{ name: 'who', value: String(x) }] }));
    }
    case 'fold': {
      return changed(page, id, (one) =>
        one.kind === 'shape' ? { ...one, collapsed: !one.collapsed } : one,
      );
    }
    case 'join': {
      const straight = drawn.filter((one) => one.kind === 'shape' && isStraight(page, one));
      const other = straight[Math.abs(x) % straight.length]?.id ?? id;
      return changed(page, id, (one) =>
        one.kind === 'line' && other !== id ? { ...one, to: endAt(other) } : one,
      );
    }
    case 'dark': {
      return changed(page, id, (one) => ({
        ...one,
        darks: { '#ffffff': `#0000${String(10 + Math.abs(x))}` },
      }));
    }
    case 'clip': {
      return changed(page, id, (one) =>
        one.kind === 'shape' ? { ...one, clips: one.clips !== true } : one,
      );
    }
    case 'front': {
      return ordered(page, [id], 'front');
    }
    case 'delete': {
      return removed(page, [id]);
    }
    default: {
      return does satisfies never;
    }
  }
}
/** Rounded as it is drawn: a way that only moved is added to, which leaves another last digit. */
const round = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_, one: unknown) => (typeof one === 'number' ? tidy(one) : one)),
  );
/** All that is seen, and the order in which it is there. */
const seenIn = (scene: Scene): unknown =>
  round({
    order: scene.order,
    placed: [...scene.placed].map(([id, { box, rotation, shape }]) => [id, box, rotation, shape]),
    lines: [...scene.lines].map(([id, { points, line }]) => [id, points, line]),
    drawn: scene.marks.map(svgText),
  });

oracle<Made>({
  law: 'a page laid out from the step before is the page laid out as a whole',
  authority:
    'packages/core/src/draw/scene.ts "What did not change since `before` is taken from there"',
  inputs,
  edges: [],
  async check(made) {
    const options = { measure: guessed, live: true, colors: 'both' } as const;
    let page = pageOf(made);
    let scene = sceneOf(page, options);
    made.steps.forEach((step) => {
      // As in a drag, each step of which begins at the page from before the drag
      const aside = after(page, { ...step, x: -step.x, y: step.y + 1 });
      scene = sceneOf(aside, options, scene);
      expect(seenIn(scene)).toEqual(seenIn(sceneOf(aside, options)));
      page = after(page, step);
      scene = sceneOf(page, options, scene);
      expect(seenIn(scene)).toEqual(seenIn(sceneOf(page, options)));
    });
  },
});
