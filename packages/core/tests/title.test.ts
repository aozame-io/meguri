/** The title above a diagram of Mermaid, from what stands before it or from a statement of its own. */
import { describe, expect, test } from 'bun:test';

import { array, assert, constantFrom, property } from 'fast-check';

import { removed, withText } from '../src/editor/edits';
import { plain, richOf, type Shape, type Thing } from '../src/model';
import { told, type Told } from './toldEditor';

const front = (text: string, title = 'title: Our shop'): string => `---\n${title}\n---\n${text}`;
const BODIES: Readonly<Record<string, string>> = {
  flowchart: 'flowchart LR\n  a[A] --> b[B]',
  classes: 'classDiagram\n  A <|-- B',
  entities: 'erDiagram\n  A ||--o{ B : has',
  states: 'stateDiagram-v2\n  A --> B',
  sequence: 'sequenceDiagram\n  A->>B: Hi',
  plan: 'gantt\n  A :2025-01-06, 3d',
  context: 'C4Context\n  Person(a, "Al")\n  System(b, "Bank")\n  Rel(a, b, "Uses")',
  pie: 'pie\n  "a" : 1',
  timeline: 'timeline\n  2004 : Began',
  quadrant: 'quadrantChart\n  A: [0.3, 0.6]',
};
const titlesIn = (things: readonly Thing[]): Shape[] =>
  things.filter((one): one is Shape => one.kind === 'shape' && one.told?.key === '---title');
const titleOf = (all: Told): Shape | undefined => titlesIn(all.things())[0];

describe('a title before the diagram', () => {
  test.each(Object.entries(BODIES))('%s: is shown above all, and written back', (_, body) => {
    const all = told(front(body));
    const [title, ...more] = titlesIn(all.things());
    if (title === undefined) throw new Error('no title');
    expect([plain(title.text), more.length]).toEqual(['Our shop', 0]);
    const others = all
      .things()
      .filter(
        (one): one is Shape =>
          one.kind === 'shape' && one !== title && one.told?.text === undefined,
      )
      .filter(({ parent }) => parent === title.parent);
    expect(others.length).toBeGreaterThan(0);
    others.forEach(({ box }) => {
      expect(box.y).toBeGreaterThanOrEqual(title.box.y + title.box.height);
    });
    all.editor.edit((page) => withText(page, title.id, richOf('Their: "shop"')));
    expect(all.text()).toBe(front(body, String.raw`title: "Their: \"shop\""`));
    all.editor.edit((page) => removed(page, [title.id]));
    expect(all.text()).toBe(body);
    all.editor.undo();
    all.editor.undo();
    expect(all.text()).toBe(front(body));
  });
  test('what else stands there stays when the title goes', () => {
    const all = told(front(BODIES['flowchart'] ?? '', 'title: x\nconfig:\n  theme: dark'));
    all.editor.edit((page) =>
      removed(
        page,
        titlesIn(page.things).map(({ id }) => id),
      ),
    );
    expect(all.text()).toBe(front(BODIES['flowchart'] ?? '', 'config:\n  theme: dark'));
  });
  test.each([
    ["title: 'It''s ours' # why", "It's ours"],
    [String.raw`title: "a \"b\""`, 'a "b"'],
    ['title: Shop & co\r', 'Shop & co'],
  ])('%j', (line, label) => {
    expect(plain(titleOf(told(front(BODIES['states'] ?? '', line)))?.text ?? [])).toBe(label);
  });
  test('none is shown for an empty one, or one of something else', () => {
    ['title:', 'title: ""', 'config:\n  title: x'].forEach((line) => {
      expect(titleOf(told(front(BODIES['flowchart'] ?? '', line)))).toBeUndefined();
    });
  });
});

test('the title can be all that is left, and stays when the rest is written anew', () => {
  const statement = 'C4Context\n  title Log in\n  Person(a, "Al")';
  [statement, front('C4Context\n  Person(a, "Al")'), front('flowchart LR\n  a[A]')].forEach(
    (text) => {
      const all = told(text);
      const label = plain(titleOf(all)?.text ?? []);
      const others = all
        .things()
        .flatMap((one) =>
          one.kind === 'shape' && one.told?.key !== '---title' && one.told?.text === undefined
            ? [one.id]
            : [],
        );
      all.editor.edit((page) => removed(page, others));
      const again = told(all.text());
      expect(again.texts()).toEqual([label]);
      expect(again.text()).toBe(all.text());
    },
  );
});

describe('a title that is a statement', () => {
  test.each([
    ['sequenceDiagram\n  title: Log in\n  A->>B: Hi', '  title: Sign on\n', '  title: Log in\n'],
    [
      'C4Context\n  title Log in\n  Person(a, "Al")\n  System(b, "Bank")',
      '  title Sign on\n',
      '  title Log in\n',
    ],
  ])('%j', (text, after, before) => {
    const all = told(text);
    const title = titleOf(all);
    expect(plain(title?.text ?? [])).toBe('Log in');
    all.editor.edit((page) => withText(page, title?.id ?? '', richOf('Sign on')));
    expect(all.text()).toBe(text.replace(before, after));
    all.editor.edit((page) =>
      removed(
        page,
        titlesIn(page.things).map(({ id }) => id),
      ),
    );
    expect(all.text()).toBe(text.replace(before, ''));
  });
});

test('whatever is done to the title, the text says the same', () => {
  const words = constantFrom(
    'x',
    'true',
    'a: b',
    '#1',
    '"',
    "it's",
    '- a',
    '題名',
    'a\nb',
    '',
    '12',
  );
  // oxlint-disable-next-line typescript/no-floating-promises -- it is no promise: the property has none in it
  assert(
    property(constantFrom(...Object.values(BODIES)), array(words), (body, labels) => {
      const all = told(front(body));
      labels.forEach((label) => {
        const title = titleOf(all);
        if (title === undefined) return;
        all.editor.edit((page) => withText(page, title.id, richOf(label)));
        const [again] = titlesIn(told(all.text()).things());
        expect(plain(again?.text ?? [])).toBe(label.replace('\n', ' '));
      });
    }),
  );
});
