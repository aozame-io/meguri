/** Gantt charts of Mermaid: the drawing that they make, and what is moved in it, as the text says it. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, nat, property, tuple } from 'fast-check';

import { inserted, moved, removed, withText } from '../src/editor/edits';
import { DiagramError } from '../src/file/error';
import { newShape } from '../src/file/fresh';
import { plain, richOf, type Page, type Shape, type Thing } from '../src/model';
import { loadLate } from '../src/more/later';
import { keyedThings } from '../src/written/keys';
import { DAY } from '../src/written/planDates';
import { readPlan } from '../src/written/plans';
import { thingId, thingIds } from './ids';
import { open, told, type Told } from './toldEditor';

await loadLate();

const TEXT = `gantt
  title The plan
  dateFormat YYYY-MM-DD
  %% who does what
  section Look
    Ask       :done, a, 2025-01-06, 3d
    Draw      :b, after a, 4d
    Show      :milestone, after b, 0d
  section Build
    Base      :c, 2025-01-13, 2025-01-20
    Letters   : 5d
    Mend      :crit, 2025-01-20, 1w`;
const withBox = (page: Page, id: string, box: Shape['box']): Page => ({
  ...page,
  things: page.things.map((one) => (one.id === id && one.kind === 'shape' ? { ...one, box } : one)),
});
const wide = (all: Told): number => {
  const tick = all.things().find(({ told: own }) => own?.key?.startsWith('tick ') === true);
  const [, from = '0', to = '1'] = tick?.told?.key?.split(' ') ?? [];
  return tick?.kind === 'shape' ? (tick.box.width / (Number(to) - Number(from))) * DAY : 0;
};
const go = (all: Told, name: string, days: number, rows = 0): void => {
  const by = { x: days * wide(all), y: rows * 32 };
  all.editor.edit((page) => moved(page, [all.shape(name).id], by));
};
const after = (change: (all: Told) => void, text = TEXT): string => {
  const all = told(text);
  change(all);
  return all.text();
};
const swap = (from: string, to: string): string => TEXT.replace(from, to);

describe('what is moved in the drawing', () => {
  test('nothing changes when nothing is', () => {
    expect(after(() => undefined)).toBe(TEXT);
    expect(after((all) => go(all, 'Base', 0.2))).toBe(TEXT);
  });
  test('gets another date, and what waits for it goes with it', () => {
    const all = told(TEXT);
    const before = all.shape('Draw').box.x;
    const day = wide(all);
    go(all, 'Ask', 2);
    expect(all.text()).toBe(swap('2025-01-06, 3d', '2025-01-08, 3d'));
    expect(all.shape('Draw').box.x - all.shape('Ask').box.x).toBeCloseTo(3 * day, -1);
    expect(before).toBeGreaterThan(0);
  });
  test('the days stay where they are on the page, also with another first one', () => {
    const all = told(TEXT);
    const placeOf = (name: string): number => {
      const { box, parent } = all.shape(name);
      const group = all.things().find(({ id }) => id === parent);
      return box.x + (group?.kind === 'shape' ? group.box.x : 0);
    };
    const [mend, ask, day] = [placeOf('Mend'), placeOf('Ask'), wide(all)];
    go(all, 'Ask', 2);
    expect(Math.abs(placeOf('Mend') - mend)).toBeLessThan(2);
    expect(Math.abs(placeOf('Ask') - ask - 2 * day)).toBeLessThan(2);
  });
  test('no longer waits for another one', () => {
    expect(after((all) => go(all, 'Draw', 3))).toBe(swap('after a, 4d', '2025-01-12, 4d'));
    expect(after((all) => go(all, 'Letters', 1))).toBe(swap(': 5d', ': 2025-01-21, 5d'));
  });
  test('two that are moved together still wait for each other', () => {
    const all = told(TEXT);
    const ids = [all.shape('Ask').id, all.shape('Draw').id];
    all.editor.edit((page) => moved(page, ids, { x: 2 * wide(all), y: 0 }));
    expect(all.text()).toBe(swap('2025-01-06, 3d', '2025-01-08, 3d'));
  });
  test('an end that has a date gets another one', () => {
    expect(after((all) => go(all, 'Base', -1))).toBe(
      swap('2025-01-13, 2025-01-20', '2025-01-12, 2025-01-19'),
    );
  });
  test('the arrow keys go by days and rows', () => {
    const all = told(TEXT);
    all.editor.select([all.shape('Ask').id]);
    all.commands.nudge({ x: 1, y: 0 });
    all.commands.nudge({ x: 1, y: 0 });
    expect(all.text()).toBe(swap('2025-01-06, 3d', '2025-01-08, 3d'));
  });
  test('comes to another row and section', () => {
    expect(after((all) => go(all, 'Ask', 0, 3))).toBe(`gantt
  title The plan
  dateFormat YYYY-MM-DD
  %% who does what
  section Look
    Draw      :b, after a, 4d
    Show      :milestone, after b, 0d
  section Build
    Base      :c, 2025-01-13, 2025-01-20
    Ask       :done, a, 2025-01-06, 3d
    Letters   : 2025-01-20, 5d
    Mend      :crit, 2025-01-20, 1w`);
  });
});
const pull = (all: Told, name: string, days: number): void => {
  const { id, box } = all.shape(name);
  all.editor.edit((page) => withBox(page, id, { ...box, width: box.width + days * wide(all) }));
};
describe('what else is done to it', () => {
  test('a wider bar takes longer', () => {
    expect(after((all) => pull(all, 'Ask', 2))).toBe(swap('06, 3d', '06, 5d'));
    expect(after((all) => pull(all, 'Mend', 7))).toBe(swap('1w', '2w'));
    expect(after((all) => pull(all, 'Base', 1))).toBe(swap('13, 2025-01-20', '13, 2025-01-21'));
  });
  test('days without work do not count', () => {
    const text = 'gantt\n  excludes weekends\n  A :2025-01-09, 2d\n  B :5d';
    // From Thursday to the next Thursday, with a weekend in between
    expect(after((all) => pull(all, 'A', 3), text)).toBe(text.replace('2d', '5d'));
  });
  test('another name, title and section', () => {
    const write = (name: string, to: string) => (all: Told) =>
      all.editor.edit((page) => withText(page, all.shape(name).id, richOf(to)));
    expect(after(write('Ask', 'Ask: all'))).toBe(swap('Ask  ', 'Ask#58; all  '));
    expect(after(write('The plan', 'Next plan'))).toBe(swap('The plan', 'Next plan'));
    expect(after(write('Build', 'Make'))).toBe(swap('Build', 'Make'));
    const all = told(after(write('Ask', 'title one')));
    expect(all.shape('title one').box.x).toBe(told(TEXT).shape('Ask').box.x);
  });
  test('one that is taken away leaves the others where they are', () => {
    expect(after((all) => all.editor.edit((page) => removed(page, [all.shape('Ask').id])))).toBe(
      TEXT.replace(/ {4}Ask.*\n/u, '').replace('after a', '2025-01-09'),
    );
  });
  test('a copy and a new bar are new tasks', () => {
    const all = told(TEXT);
    const base = all.shape('Base');
    const copy: Shape = {
      ...base,
      id: thingId('copy'),
      box: { ...base.box, x: base.box.x + wide(all), y: base.box.y + 32 },
    };
    all.editor.edit((page) => inserted(page, [copy]));
    expect(all.text()).toContain(': 5d\n    Base :2025-01-14, 7d\n    Mend');
    const parent = thingId(base.parent ?? '');
    const next = { ...newShape('rhombus', parent, { ...all.shape('Ask').box, width: 20 }) };
    all.editor.edit((page) => inserted(page, [{ ...next, text: richOf('Party') }]));
    expect(all.text()).toContain('Party :milestone, 2025-01-06, 0d\n');
  });
  test('the look that somebody gave a bar stays, also with another name', () => {
    const all = told(TEXT);
    const { id } = all.shape('Ask');
    all.editor.edit((page) => ({
      ...page,
      things: page.things.map((one) =>
        one.id === id && one.kind === 'shape'
          ? { ...one, look: { ...one.look, fill: '#123456' } }
          : one,
      ),
    }));
    all.editor.edit((page) => withText(page, id, richOf('Ask them')));
    go(all, 'Ask them', 4);
    expect(all.shape('Ask them').look.fill).toBe('#123456');
    expect(all.shape('Ask them').id).toBe(id);
  });
  test('a time that the text has no words for is not taken', () => {
    const text = 'gantt\n  dateFormat HH:mm\n  A :10:00, 60m\n  B :120m';
    const all = told(text);
    const { id, box } = all.shape('A');
    all.editor.edit((page) => moved(page, [id], { x: 40 * box.width, y: 0 }));
    expect(all.text()).toBe(text);
    expect(all.shape('A').box).toEqual(box);
  });
});
test('a chart that was made larger keeps its size, and its text follows', () => {
  const all = told(TEXT);
  const group = all.things().find(({ told: own }) => own?.text !== undefined);
  all.editor.edit((page) => ({
    ...page,
    things: page.things.map((one) =>
      one.kind === 'shape' && one.parent === group?.id
        ? { ...one, box: { ...one.box, x: one.box.x * 2, width: one.box.width * 2 } }
        : one,
    ),
  }));
  go(all, 'Ask', 2);
  expect(all.text()).toBe(swap('2025-01-06, 3d', '2025-01-08, 3d'));
});
test('a line that cannot be read is named', () => {
  const wrong = (text: string): unknown => {
    try {
      readPlan(text);
      return undefined;
    } catch (error) {
      return error instanceof DiagramError ? error.line : error;
    }
  };
  expect(wrong('gantt\n  A :2025-01-01, 1d\n  what')).toBe(3);
  expect(wrong('gantt\n  A :2025-13-01, 1d')).toBe(2);
  expect(wrong('gantt\n  A :1d')).toBe(2);
});

const TEXTS = [
  TEXT,
  'gantt\n  excludes weekends, 2025-01-08\n  A :a, 2025-01-06, 5d\n  B :b, after a, 3d\n  section S\n  C :until b\n  D :vert, 2025-01-10, 0d\n  A :2d',
  'gantt\n  dateFormat YYYY-MM-DD HH:mm\n  inclusiveEndDates\n  Start :milestone, 2025-01-06 09:00, 5m\n  Do it :crit, x, 2025-01-06 10:30, 90m\n  Rest :after x, 2025-01-06 15:00\n  click x href "https://example.com"',
  '---\ntitle: x\n---\ngantt\n  %% note\n  dateFormat DD.MM.YY\n  section One\n  A :03.02.25, 1M\n  section None\n  section Two\n  B :1w',
];
/** Each copy gets an id of its own, as in the editor. */
let made = 0;
/** The drawing is always the one that its text makes. */
function isAsTold(all: Told): void {
  const text = all.text();
  const group = all.things().find(({ told: own }) => own?.text !== undefined);
  const wanted = keyedThings(text, { layer: thingId('g'), route: 'around' });
  const placeOf = (things: readonly Thing[]): string[] =>
    things
      .flatMap((one) => {
        if (one.kind !== 'shape') return [];
        const { x, y, width, height } = one.box;
        return [`${one.told?.key ?? '?'} ${[x, y, width, height].join(' ')} ${plain(one.text)}`];
      })
      .toSorted();
  const inside = all.things().filter(({ parent }) => parent === group?.id);
  expect(placeOf(inside)).toEqual(placeOf(wanted));
}
test('whatever is done, the drawing and its text say the same', () => {
  const step = tuple(nat(6), nat(99), nat(60), nat(5));
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(constantFrom(...TEXTS), array(step, { minLength: 1, maxLength: 7 }), (text, steps) => {
      const all = told(text);
      steps.forEach(([kind, a, b, c]) => {
        const tasks = all
          .things()
          .filter(
            (one): one is Shape =>
              one.kind === 'shape' && one.told?.key?.startsWith('task ') === true,
          );
        const [one, other] = [tasks[a % tasks.length], tasks[b % tasks.length]];
        if (one === undefined || other === undefined) return;
        const by = { x: (b - 30) * 9, y: (c - 2) * 32 };
        const name = ['new', 'title x', 'A', 'a: b #1; c', '', 'x\ny'][c] ?? '';
        const edits = [
          () => all.editor.edit((page) => moved(page, [one.id], { ...by, y: 0 })),
          () => all.editor.edit((page) => moved(page, [one.id], by)),
          () => all.editor.edit((page) => moved(page, [...new Set([one.id, other.id])], by)),
          () =>
            all.editor.edit((page) =>
              withBox(page, one.id, { ...one.box, width: Math.max(2, one.box.width + by.x) }),
            ),
          () => all.editor.edit((page) => withText(page, one.id, richOf(name))),
          () => all.editor.edit((page) => (tasks.length < 3 ? page : removed(page, [one.id]))),
          () => {
            const copy = { ...one, id: thingId(`n${String((made += 1))}`) };
            all.editor.edit((page) => moved(inserted(page, [copy]), thingIds(copy.id), by));
          },
        ];
        const count = tasks.length;
        edits[kind]?.();
        isAsTold(all);
        const now = readPlan(all.text()).tasks.length;
        expect(now).toBe(count + (kind === 6 ? 1 : 0) - (kind === 5 && count > 2 ? 1 : 0));
      });
      all.editor.undo();
      if (all.things().length > 1) isAsTold(all);
    }),
    { numRuns: Number(process.env['ORACLE_RUNS'] ?? 150) },
  );
});
test('typing in the text puts everything where it says', () => {
  const all = told(TEXT);
  go(all, 'Ask', 2);
  const group = all.things().find(({ told: own }) => own?.text !== undefined);
  all.commands.write(thingId(group?.id ?? ''), swap('2025-01-06, 3d', '2025-01-02, 9d'));
  isAsTold(all);
  expect(open(all.editor.diagram()).text()).toBe(swap('2025-01-06, 3d', '2025-01-02, 9d'));
});
