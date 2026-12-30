/** What the real Mermaid reads or shows in a way of its own, found by comparing both. */
import { describe, expect, test } from 'bun:test';

import { plain, type Line, type Shape, type Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { told } from './toldEditor';

const thingsOf = (text: string): readonly Thing[] => diagramFromText(text).pages[0]?.things ?? [];
const shapesOf = (text: string): Shape[] =>
  thingsOf(text).filter((one): one is Shape => one.kind === 'shape');
const linesOf = (text: string): Line[] =>
  thingsOf(text).filter((one): one is Line => one.kind === 'line');
const shapeOf = (text: string, label: string): Shape => {
  const found = shapesOf(text).find((one) => plain(one.text) === label);
  if (found === undefined) throw new Error(`no ${label}`);
  return found;
};
/** The label of what one lies in. */
const homeIn = (text: string, label: string): string | undefined => {
  const shapes = shapesOf(text);
  const parent = shapes.find((one) => plain(one.text) === label)?.parent;
  const outer = shapes.find(({ id }) => id === parent);
  return outer && plain(outer.text);
};

describe('subgraphs', () => {
  test('one that is named in another one lies in it', () => {
    const text = 'flowchart TD\n subgraph one\n a\n end\n subgraph two\n one --> b\n end';
    expect(['one', 'a', 'b', 'two'].map((label) => homeIn(text, label))).toEqual([
      'two',
      'one',
      'two',
      undefined,
    ]);
  });
  test('a box lies in the first one that ends of those that name it', () => {
    const text =
      'flowchart TD\n subgraph out\n a\n subgraph in\n a\n end\n end\n subgraph late\n a\n end';
    expect(homeIn(text, 'a')).toBe('in');
  });
  test('two that name each other do not lie in themselves', () => {
    const text = 'flowchart TD\n subgraph one\n two\n end\n subgraph two\n one\n end';
    expect(['one', 'two'].filter((label) => homeIn(text, label) === undefined)).toHaveLength(1);
  });
});

describe('what it says to who cannot see it goes on over several lines', () => {
  test.each([
    'flowchart TD\n@  A --> B',
    'classDiagram\n@  A --> B',
    'erDiagram\n@  A ||--o{ B : x',
    'stateDiagram-v2\n@  A --> B',
    'sequenceDiagram\n@  A->>B: x',
    'agentflow TD\n@  A --> B',
    'gantt\n@  A :2025-01-06, 3d',
  ])('%j', (body) => {
    const text = body.replace('@', '  accDescr {\n    what is\n    A --> C in it\n  }\n');
    const shown = (one: string): string[] => shapesOf(one).map((shape) => plain(shape.text));
    expect(shown(text)).toEqual(shown(body.replace('@', '')));
    expect(told(text).text()).toBe(text);
  });
});

test('a comment stands behind a statement of agents, but not in quotes', () => {
  const text = 'agentflow TD\n  a["50 %% off"] --> b["B"] %% c --> d';
  expect(shapeOf(text, '50 %% off')).toBeDefined();
  expect(linesOf(text)).toHaveLength(1);
  expect(told(text).text()).toBe(text);
});
test('ends of lines from Windows end the rules of a grammar', () => {
  const text = 'railroad-abnf\na = "x" b ;\nb = "y" ; one\n  "z" ;\n';
  const labels = (one: string): string[] => shapesOf(one).map((shape) => plain(shape.text));
  expect(labels(text.replaceAll('\n', '\r\n'))).toEqual(labels(text));
});

describe('architecture', () => {
  const text =
    'architecture-beta\n service db(database)[Data] in priv\n group priv(cloud)[Private] in all\n group all(cloud)[All]';
  test('a group can be told after what lies in it', () => {
    expect(homeIn(text, 'Data')).toBe('Private');
    expect(homeIn(text, 'Private')).toBe('All');
    const order = shapesOf(text).map((one) => plain(one.text));
    expect(order.indexOf('All')).toBeLessThan(order.indexOf('Private'));
    expect(told(text).text()).toBe(text);
  });
  test.each([
    'group a(cloud)[A] in b\n group b(cloud)[B] in a',
    'group a(cloud)[A] in a',
    'service a(server)[A] in b',
    'service a(server)[A]\n service b(server)[B] in a',
  ])('%j is refused', (body) => {
    expect(() => diagramFromText(`architecture-beta\n ${body}`)).toThrow();
  });
});

describe('charts', () => {
  test('a value too many of a radar has no axis', () => {
    expect(() =>
      diagramFromText('radar-beta\n axis a, b, c\n curve x{1, 2, 3, 4}\n curve y{1, 2, 3}'),
    ).not.toThrow();
  });
  test('a link of a map to nothing is not drawn, and stays in the text', () => {
    const map = 'wardley-beta\ncomponent A [0.5, 0.5]\ncomponent B [0.2, 0.2]\n';
    const text = `${map}A -> Z\nA +< B\nA +<> B`;
    expect(linesOf(text)).toHaveLength(linesOf(map).length + 2);
    expect(told(text).text()).toBe(text);
  });
  test('the words of the marks of a map stand where the text says', () => {
    const map = (place: string): string =>
      `wardley-beta\ncomponent A [0.5, 0.5]\nannotations ${place}\nannotation 1,[0.4, 0.4] "First"\nannotation 2,[0.3, 0.3] "Second"`;
    const boxIn = (place: string) =>
      shapesOf(map(place)).find((one) => plain(one.text).includes('First'))?.box;
    const [near, far] = [boxIn('[0.9, 0.1]'), boxIn('[0.4, 0.5]')];
    expect(near?.x ?? 0).toBeLessThan(far?.x ?? 0);
    expect(near?.y ?? 0).toBeLessThan(far?.y ?? 0);
  });
  test('an axis that goes on to nothing shows an arrow, which is not in the text', () => {
    const text = 'quadrantChart\n  x-axis Urgent -->\n  A: [0.2, 0.3]';
    expect(shapeOf(text, 'Urgent ⟶')).toBeDefined();
    expect(told(text).text()).toBe(text);
  });
  test('a circle of blocks is as wide as it is high', () => {
    const { box } = shapeOf(
      'block\n columns 2\n a(("Round")) b["A box with many words in it"]',
      'Round',
    );
    expect(box.width).toBe(box.height);
  });
  test('what lies in a small part of a tree map has small letters', () => {
    const size = (label: string): number =>
      shapeOf('treemap-beta\n"All"\n  "Big": 900\n  "Small": 3\n  "Tiny": 1', label).textLook.size;
    expect(size('Tiny\n1')).toBeLessThan(size('Big\n900'));
  });
  test('the name of what two sets have in common lies in both, and not in the third', () => {
    const text =
      'venn-beta\n set A: 20\n set B: 12\n set C: 12\n union A,B["Both"]\n union A,C["Other"]';
    const shapes = shapesOf(text);
    const circles = shapes.filter(({ shape }) => shape === 'ellipse').map(({ box }) => box);
    const { box } = shapeOf(text, 'Both');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    expect(
      circles.map((one) => {
        const r = one.width / 2;
        return Math.hypot(x - one.x - r, y - one.y - r) < r;
      }),
    ).toEqual([true, true, false]);
  });
});
test('signs that have a name', () => {
  const text = 'flowchart TD\n a["#hearts; #colon; #rarr; #Alpha; #none;"]';
  expect(plain(shapesOf(text).at(-1)?.text ?? [])).toStartWith('♥ : → ');
});
