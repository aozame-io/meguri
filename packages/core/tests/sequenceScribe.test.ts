/** What is changed in the drawing of a sequence diagram, as its text says it. */
import { describe, expect, test } from 'bun:test';

import { inserted, withLine } from '../src/editor/edits';
import { newShape } from '../src/file/fresh';
import { writeMermaid } from '../src/file/mermaid';
import { arrowOf } from '../src/looks';
import { endAt, NO_ARROW, plain, richOf, type Shape, type Thing } from '../src/model';
import { loadLate } from '../src/more/later';
import { diagramFromText } from '../src/written/fromText';
import { thingId } from './ids';
import { SEQUENCES, sequenceEdits } from './sequenceEdits';
import {
  after,
  change,
  formsOf,
  heightOf,
  lineOf,
  remove,
  send,
  START,
  write,
} from './sequencePage';
import { told, type Told } from './toldEditor';

await loadLate();

test.each([...SEQUENCES])('nothing is written anew in %j', (text) => {
  expect(told(text).text()).toBe(text);
});

describe('messages', () => {
  const TEXT = '  A->>B: one\n  %% then\n  B-->>A: two\n  A-)B: three';
  test('have another text, in the words of Mermaid', () => {
    expect(after(TEXT, (all) => write(all, lineOf(all, 'two').id, 'a; b\n#1'))).toBe(
      TEXT.replace('two', 'a#59; b<br>#35;1'),
    );
    expect(after(TEXT, (all) => write(all, lineOf(all, 'three').id, ''))).toBe(
      TEXT.replace(': three', ':'),
    );
  });
  test('go, and the comments stay', () => {
    expect(after(TEXT, (all) => remove(all, lineOf(all, 'two').id))).toBe(
      '  A->>B: one\n  %% then\n  A-)B: three',
    );
  });
  test('come where they were drawn', () => {
    const text = after(TEXT, (all) => {
      send(all, ['B', 'A'], (heightOf(all, 'one') + heightOf(all, 'two')) / 2, 'new');
    });
    expect(text).toBe('  A->>B: one\n  B->>A: new\n  %% then\n  B-->>A: two\n  A-)B: three');
    expect(after(TEXT, (all) => send(all, ['A', 'A'], 0.99, 'last'))).toBe(
      `${TEXT}\n  A->>A: last`,
    );
  });
  test('go up and down', () => {
    const text = after(TEXT, (all) => {
      const { id } = lineOf(all, 'three');
      const y = heightOf(all, 'one') - 0.02;
      const from = endAt(all.shape('A').id, { x: 0.5, y });
      all.editor.edit((page) => withLine(page, [id], { from }));
    });
    expect(text).toBe('  A-)B: three\n  A->>B: one\n  %% then\n  B-->>A: two');
  });
  test.each([
    ['none', 'A->B: one'],
    ['open', 'A-)B: one'],
    ['openThin', 'A-)B: one'],
    ['async', 'A-)B: one'],
    ['blockThin', 'A->>B: one'],
    ['cross', 'A-xB: one'],
    ['diamond', 'A->>B: one'],
  ])('with %s at the end', (key, line) => {
    const text = after(TEXT, (all) => {
      const { id } = lineOf(all, 'one');
      all.editor.edit((page) => withLine(page, [id], { end: arrowOf(key, NO_ARROW) }));
    });
    expect(text).toBe(TEXT.replace('A->>B: one', line));
  });
  test('with an arrow at the beginning only, go the other way', () => {
    const text = after(TEXT, (all) => {
      const [start, end] = ['block', 'none'].map((key) => arrowOf(key, NO_ARROW));
      const { id } = lineOf(all, 'three');
      all.editor.edit((page) =>
        withLine(page, [id], { start: start ?? NO_ARROW, end: end ?? NO_ARROW }),
      );
    });
    expect(text).toBe(TEXT.replace('A-)B: three', 'B->>A: three'));
  });
  test('that are counted are written without their number', () => {
    const counted = `  autonumber\n${TEXT}`;
    expect(after(counted, (all) => write(all, lineOf(all, '2. two').id, '2. too'))).toBe(
      counted.replace('two', 'too'),
    );
  });
});

describe('who takes part', () => {
  const TEXT =
    '  Ann->>Bo: hi\n  Note over Ann,Bo: both\n  Bo->>Ann: ho\n  link Ann: Home @ https://example.com';
  test('has another name everywhere', () => {
    expect(after(TEXT, (all) => write(all, all.shape('Ann').id, 'Eve'))).toBe(
      TEXT.replaceAll('Ann', 'Eve'),
    );
  });
  test('keeps the name in the text when the new one cannot be that', () => {
    expect(after(TEXT, (all) => write(all, all.shape('Ann').id, 'Ann Lee'))).toBe(
      `  participant Ann as Ann Lee\n${TEXT}`,
    );
    const named = `  actor Ann as Annie\n${TEXT}`;
    expect(after(named, (all) => write(all, all.shape('Annie').id, 'end'))).toBe(
      named.replace('Annie', 'end'),
    );
  });
  test('goes with all that was said, and leaves the others', () => {
    expect(after(TEXT, (all) => remove(all, all.shape('Ann').id))).toBe('  Note over Bo: both');
  });
  test('comes from the left to the right', () => {
    const add = (all: Told, x: number): void => {
      const { box, parent } = all.shape('Bo');
      const next = newShape('umlLifeline', thingId(parent ?? ''), { ...box, x: box.x + x });
      all.editor.edit((page) => inserted(page, [{ ...next, text: richOf('Cy') }]));
    };
    expect(after(TEXT, (all) => add(all, 300))).toBe(`${TEXT}\n  participant Cy`);
    expect(after(TEXT, (all) => add(all, -900))).toBe(
      `  participant Cy\n  participant Ann\n  participant Bo\n${TEXT}`,
    );
  });
  test('changes places', () => {
    const text = after(TEXT, (all) => {
      change(all, all.shape('Ann').id, (one) => ({
        ...one,
        box: { ...one.box, x: one.box.x + 600 },
      }));
    });
    // The note did not move, and is over one of them only now
    const under = TEXT.replace('Ann,Bo', 'Bo');
    expect(text).toBe(`  participant Bo\n  participant Ann\n${under}`);
  });
  test('may be moved down a little, or be longer, and nothing is said of it', () => {
    const text = after(TEXT, (all) => {
      change(all, all.shape('Bo').id, (one) => ({
        ...one,
        box: { ...one.box, y: one.box.y + 25, height: one.box.height + 90 },
      }));
    });
    expect(text).toBe(TEXT);
  });
  test('keeps its box, whose name can change', () => {
    const boxed =
      '  box Aqua Shop\n  participant A\n  participant B\n  end\n  participant C\n  A->>C: x';
    expect(after(boxed, (all) => write(all, all.shape('Shop').id, 'Store'))).toBe(
      boxed.replace('Aqua Shop', 'Aqua Store'),
    );
    expect(after(boxed, (all) => remove(all, all.shape('B').id))).toBe(
      boxed.replace('  participant B\n', ''),
    );
    expect(after(boxed, (all) => remove(all, all.shape('Shop').id))).toBe(
      '  participant A\n  participant B\n  participant C\n  A->>C: x',
    );
  });
  test('comes and goes with a message', () => {
    const late = '  A->>B: one\n  create participant C\n  B->>C: come\n  destroy C\n  C->>A: gone';
    expect(after(late, (all) => write(all, all.shape('C').id, 'Cy'))).toBe(
      late.replaceAll(/\bC\b/gu, 'Cy'),
    );
    expect(after(late, (all) => remove(all, lineOf(all, 'come').id))).toBe(
      '  A->>B: one\n  participant C\n  destroy C\n  C->>A: gone',
    );
    expect(after(late, (all) => remove(all, lineOf(all, 'gone').id))).toBe(
      late.replace('\n  destroy C\n  C->>A: gone', ''),
    );
    expect(after(late, (all) => remove(all, formsOf(all, 'umlDestroy')[0]?.id))).toBe(
      late.replace('  destroy C\n', ''),
    );
  });
});

test('a text with a fence around it, and with the line ends of Windows', () => {
  const text = '```mermaid\nsequenceDiagram\n  A->>B: one\n```';
  const fenced = told(text);
  write(fenced, lineOf(fenced, 'one').id, 'two');
  expect(fenced.text()).toBe(text.replace('one', 'two'));
  const windows = `${START}  A->>B: one\n  B->>A: two`.replaceAll('\n', '\r\n');
  const all = told(windows);
  send(all, ['A', 'B'], 0.99, 'three');
  expect(all.text()).toBe(`${windows}\r\n  A->>B: three`);
});
test('the text is changed after the drawing was, and nothing of either is lost', () => {
  const all = told(`${START}  A->>B: one\n  B->>A: two`);
  write(all, lineOf(all, 'one').id, 'first');
  all.editor.select([thingId(all.things().find((one) => one.told?.text !== undefined)?.id ?? '')]);
  all.commands.retell(`${all.text()}\n  A->>B: three`);
  expect(all.lines().map((one) => plain(one.text))).toEqual(['first', 'two', 'three']);
  expect(all.text()).toBe(`${START}  A->>B: first\n  B->>A: two\n  A->>B: three`);
});

/** What is on a page, wherever it is. */
function countsOf(things: readonly Thing[]) {
  const shapes = things.filter((one): one is Shape => one.kind === 'shape');
  const said = (all: readonly Thing[]): string[] =>
    all
      .map(({ text }) =>
        plain(text)
          .replace(/^\d+(?:\. |$)/u, '')
          .trim(),
      )
      .toSorted((a, b) => (a < b ? -1 : 1));
  const lives = new Set(shapes.flatMap(({ shape, id }) => (shape === 'umlLifeline' ? [id] : [])));
  return {
    players: said(shapes.filter(({ id }) => lives.has(id))),
    messages: said(things.filter(({ kind }) => kind === 'line')),
    notes: said(shapes.filter(({ look }) => look.fill === '#fff9c4')),
    frames: shapes.filter(({ shape }) => shape === 'umlFrame').length,
    works: shapes.filter(
      ({ parent = '', shape }) => shape === 'rectangle' && lives.has(thingId(parent)),
    ).length,
  };
}
test('any edits are told, and are read as they were drawn', () => {
  sequenceEdits(({ page, text }) => {
    const drawn = countsOf(page.things());
    if (drawn.players.length === 0) return;
    // It would be a flowchart if the text could not say it
    expect(writeMermaid(page.editor.diagram()).trim()).toBe(text.trim());
    expect(countsOf(diagramFromText(text).pages[0]?.things ?? [])).toEqual(drawn);
  });
});
