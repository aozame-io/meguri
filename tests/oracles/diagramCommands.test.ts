/**
 * Whatever is pressed in whatever order, the drawing stays whole: every id once, everything in something that is there,
 * lines between things that are there, and numbers that can be drawn. What is on the screen is what a fresh look at
 * the page gives, undo leads back to the start, and the file of the drawing opens again as the same drawing.
 *
 *   a table, chosen, grouped, turned into a component, copied, undone, the copy put into a lane, … → still a drawing
 *
 * Nothing here is worked out from the code: these are the rules that a page has to keep after any edit.
 */
import { expect } from 'bun:test';

import { array, constantFrom, integer, nat, record } from 'fast-check';

import { svgText } from '../../packages/core/src/canvas/marks';
import { sceneOf, type Scene } from '../../packages/core/src/draw/scene';
import { guessed } from '../../packages/core/src/draw/text';
import { loadDynamo } from '../../packages/core/src/dynamo/later';
import { readDiagram, writeDiagram } from '../../packages/core/src/file/open';
import type { Diagram, Page, Thing } from '../../packages/core/src/model';
import { drawnAlone } from '../../packages/core/src/templates/drawnAlone';
import { TEMPLATES } from '../../packages/core/src/templates/templates';
import { DOINGS, type Chance } from '../../packages/core/tests/anyCommand';
import { askAll } from '../../packages/core/tests/anyQuestion';
import { thingId } from '../../packages/core/tests/ids';
import { open, type Told } from '../../packages/core/tests/toldEditor';
import { oracle } from './oracle';

// One of the templates is a design for DynamoDB, which is drawn at once here
await loadDynamo();
const NAMES = Object.keys(DOINGS);
type Step = { does: string; chances: number[] };
type Made = { template: number; steps: Step[] };
const steps = array(
  record({
    does: constantFrom(...NAMES),
    chances: array(nat(9999), { minLength: 6, maxLength: 6 }),
  }),
  { minLength: 5, maxLength: 25 },
);
const inputs = record({ template: integer({ min: 0, max: TEMPLATES.length }), steps });

function opened(at: number): Told {
  const template = TEMPLATES[at];
  return template === undefined ? open() : open(drawnAlone(template, 'en', guessed));
}
/** The same chances give the same picks, so that a failing input fails again. */
function chanceOf(chances: readonly number[]): Chance {
  let turn = 0;
  const next = (): number => chances[(turn += 1) % chances.length] ?? 0;
  return {
    pick: (all) => all[next() % all.length],
    number: (from, to) => from + (next() % (to - from + 1)),
  };
}
const act = async (told: Told, { does, chances }: Step): Promise<void> => {
  await DOINGS[does]?.(told, chanceOf(chances));
};

/** What is wrong with a page, in words. */
function wrongIn({ things }: Page): string[] {
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  const isHeld = (thing: Thing, left = things.length): boolean => {
    if (thing.kind === 'layer') return true;
    const outer = byId.get(thingId(thing.parent ?? ''));
    return outer !== undefined && left > 0 && isHeld(outer, left - 1);
  };
  return [
    ...(byId.size < things.length ? ['an id twice'] : []),
    ...(things.some(({ kind }) => kind === 'layer') ? [] : ['no layer']),
    ...things.flatMap((thing) => {
      const wrong = isHeld(thing) ? [] : [`${thing.kind} ${thing.id} lies in nothing`];
      if (thing.kind === 'shape') {
        const { x, y, width, height } = thing.box;
        const isDrawn = [x, y, width, height, thing.rotation].every(Number.isFinite);
        if (!isDrawn || width < 0 || height < 0) wrong.push(`the box of ${thing.id}`);
      }
      if (thing.kind === 'line')
        [thing.from, thing.to].forEach((end) => {
          const isThere = end.thing === undefined ? end.point !== undefined : byId.has(end.thing);
          if (!isThere) wrong.push(`${thing.id} ends nowhere`);
        });
      return wrong;
    }),
  ];
}
const wrongWith = ({ pages }: Diagram): string[] => [
  ...(new Set(pages.map(({ id }) => id)).size < pages.length ? ['a page twice'] : []),
  ...pages.flatMap(wrongIn),
];

/** What is seen, with the numbers as they are drawn. */
const seenIn = ({ order, marks }: Scene): string =>
  [...order.map(({ id }) => id), ...marks.map(svgText)].join('\n');

oracle<Made>({
  law: 'whatever is done, the drawing stays whole, and what is seen is what is on the page',
  authority:
    'packages/core/src/model.ts, and scene.ts "What did not change since `before` is taken from there"',
  inputs,
  edges: [],
  async check(made) {
    const told = opened(made.template);
    const { editor } = told;
    editor.scene();
    await made.steps.reduce(async (before, step) => {
      await before;
      await act(told, step);
      expect(wrongWith(editor.diagram())).toEqual([]);
      const { things } = editor.page();
      const there = new Set(things.map(({ id }) => id));
      expect(editor.selection().filter((id) => !there.has(id))).toEqual([]);
      askAll(told);
      const seen = seenIn(editor.scene());
      expect(seen).toBe(
        seenIn(sceneOf(editor.page(), { measure: guessed, live: true, colors: 'both' })),
      );
      expect(seen).not.toMatch(/"[^"]*\b(?:NaN|Infinity)\b[^"]*"/u);
    }, Promise.resolve());
  },
});

oracle<Made>({
  law: 'undo leads back from anything that was done, and redo to it again',
  authority: 'docs/editor.md "The keyboard" (Ctrl+Z, Ctrl+Shift+Z)',
  inputs,
  edges: [],
  async check(made) {
    const told = opened(made.template);
    const { editor } = told;
    const first = editor.diagram();
    await made.steps
      .filter(({ does }) => does !== 'undo' && does !== 'redo')
      .reduce(async (before, step) => {
        await before;
        await act(told, step);
      }, Promise.resolve());
    const last = editor.diagram();
    made.steps.forEach(() => {
      editor.undo();
      editor.undo();
    });
    expect(editor.diagram()).toBe(first);
    made.steps.forEach(() => {
      editor.redo();
      editor.redo();
    });
    expect(editor.diagram()).toBe(last);
  },
});

/** Without what only a file has, and with nothing where an empty list says as much. */
const bare = (diagram: Diagram): unknown =>
  JSON.parse(
    JSON.stringify(diagram, (key, value: unknown) => {
      if (key === 'kept' || key === 'format') return undefined;
      const isEmpty =
        ['styles', 'styled'].includes(key) &&
        Object.values(value ?? {}).every(
          (one) => one === undefined || (Array.isArray(one) && one.length === 0),
        );
      if (isEmpty) return undefined;
      return key === 'lengths' && Array.isArray(value) && value.length === 0 ? undefined : value;
    }),
  );

oracle<Made>({
  law: 'the file of a drawing opens as the drawing that was saved, whatever was done to it',
  authority: 'docs/editor.md "Two forms of files"',
  inputs,
  edges: [],
  async check(made) {
    const told = opened(made.template);
    await made.steps.reduce(async (before, step) => {
      await before;
      await act(told, step);
    }, Promise.resolve());
    const diagram = told.editor.diagram();
    expect(bare(await readDiagram(writeDiagram(diagram, 'json')))).toEqual(bare(diagram));
    // The other form has other words for some things, but says the same when it is saved once more
    const file = writeDiagram(diagram, 'drawio');
    const again = await readDiagram(file);
    expect(wrongWith(again)).toEqual([]);
    expect(writeDiagram(again, 'drawio')).toBe(file);
  },
});

oracle<Made>({
  law: 'nothing that is pressed changes a drawing that is only looked at',
  authority: 'docs/editor.md, the prop `readOnly`',
  inputs,
  edges: [],
  async check(made) {
    const told = opened(made.template);
    const before = told.editor.diagram();
    told.editor.set({ fixed: true });
    await made.steps.reduce(async (last, step) => {
      await last;
      await act(told, step);
    }, Promise.resolve());
    expect(told.editor.diagram()).toBe(before);
  },
});
