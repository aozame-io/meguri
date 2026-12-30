/** What is changed in the drawing of a flowchart, as its text says it. */
import { describe, expect, test } from 'bun:test';

import { rehomed } from '../src/editor/containers';
import { inserted, patched, removed, withLine, withLook, withText } from '../src/editor/edits';
import { newLine, newShape } from '../src/file/fresh';
import { endAt, richOf, type Shape, type Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';
import { randomEdits } from './scribeEdits';
import { open, told, type Told } from './toldEditor';

const TEXT = `---
title: Shop
---
flowchart TD
    %% the start
    A["Take order"] --> B{In stock?}
    B -- yes --> C[Pack it] & D[Bill]:::hot
    B -->|no| E(Wait); E --> B

    subgraph ship [Shipping]
        C --> F[[Label]]
        %% inside
        F --> G((Out))
    end
    D -.-> G
    classDef hot fill:#f96
    style A fill:#fff
    linkStyle 3 stroke:red
    linkStyle 0,6 stroke:blue
    click A "https://example.com"`;

/** The lines that a change takes from the text (`-`), and those that it puts there (`+`). */
function changes(change: (all: Told) => void, text = TEXT): string[] {
  const all = told(text);
  change(all);
  const [before, after] = [text.split('\n'), all.text().split('\n')];
  const only = (own: string[], others: string[], sign: string): string[] => {
    const left = [...others];
    return own.flatMap((line) => {
      const at = left.indexOf(line);
      if (at !== -1) left.splice(at, 1);
      return at === -1 ? [`${sign} ${line.trim()}`] : [];
    });
  };
  return [...only(before, after, '-'), ...only(after, before, '+')];
}
const saying =
  (from: string, to: string) =>
  ({ editor, shape }: Told): void =>
    editor.edit((page) => withText(page, shape(from).id, richOf(to)));
const without =
  (...names: string[]) =>
  ({ editor, shape }: Told): void =>
    editor.edit((page) =>
      removed(
        page,
        names.map((name) => shape(name).id),
      ),
    );
const intoForm =
  (name: string, change: Partial<Shape>) =>
  ({ editor, shape }: Told): void =>
    editor.edit((page) =>
      patched(page, [shape(name).id], (thing: Thing) =>
        thing.kind === 'shape' ? { ...thing, ...change } : thing,
      ),
    );

describe('a flowchart keeps what somebody wrote', () => {
  test('all of it, when nothing was changed or only places were', () => {
    expect(changes(() => undefined)).toEqual([]);
    expect(changes(intoForm('Bill', { box: { x: 0, y: 0, width: 300, height: 90 } }))).toEqual([]);
    const windows = TEXT.replaceAll('\n', '\r\n');
    expect(told(windows).text()).toBe(windows);
  });
  test('but for the line that says a text, in quotes where it needs them', () => {
    expect(changes(saying('Bill', 'Pay'))).toEqual([
      '- B -- yes --> C[Pack it] & D[Bill]:::hot',
      '+ B -- yes --> C[Pack it] & D[Pay]:::hot',
    ]);
    expect(changes(saying('Bill', 'a "b"\n#1; [c]'))[1]).toContain(
      'D["a #quot;b#quot;<br>#35;1; [c]"]',
    );
    expect(changes(saying('Out', 'end'))[1]).toBe('+ F --> G(("end"))');
    expect(changes(saying('Shipping', 'Send'))[1]).toBe('+ subgraph ship [Send]');
  });
  test('and the comments beside what is gone', () => {
    const all = told(TEXT);
    without('Label')(all);
    expect(all.text()).toContain('        C\n        %% inside\n        G((Out))\n');
  });
  test('in a block of a Markdown file', () => {
    const text = '```mermaid\nflowchart TD\n  a --> b\n```\n';
    const all = told(text);
    saying('b', 'c')(all);
    expect(all.text()).toBe('```mermaid\nflowchart TD\n  a --> b[c]\n```\n');
  });
});

describe('lines of a flowchart', () => {
  test('fall out of a chain, and the numbers of the others follow', () => {
    expect(changes(without('Pack it'))).toEqual([
      '- B -- yes --> C[Pack it] & D[Bill]:::hot',
      '- C --> F[[Label]]',
      '- linkStyle 3 stroke:red',
      '- linkStyle 0,6 stroke:blue',
      '+ B -- yes --> D[Bill]:::hot',
      '+ F[[Label]]',
      '+ linkStyle 2 stroke:red',
      '+ linkStyle 0,4 stroke:blue',
    ]);
    const cut = ({ editor, line }: Told): void =>
      editor.edit((page) => removed(page, [line('b', 'c').id]));
    expect(changes(cut, 'graph LR\n  a --> b --> c --> d')).toEqual([
      '- a --> b --> c --> d',
      '+ a --> b',
      '+ c --> d',
    ]);
  });
  test('say another text, and only their own', () => {
    const change = ({ editor, line }: Told): void =>
      editor.edit((page) => withText(page, line('In stock?', 'Bill').id, richOf('soon')));
    expect(changes(change)).toEqual([
      '- B -- yes --> C[Pack it] & D[Bill]:::hot',
      '+ B -- yes --> C[Pack it]',
      '+ B -- soon --> D[Bill]:::hot',
    ]);
  });
  test('go to another shape, and have other heads and dashes', () => {
    const text = 'graph TD\n  a -->|x| b\n  c';
    const turned = ({ editor, line, shape }: Told): void =>
      editor.edit((page) => withLine(page, [line('a', 'b').id], { to: endAt(shape('c').id) }));
    expect(changes(turned, text)).toEqual(['- a -->|x| b', '+ b', '+ a -->|x| c']);
    const dashed = ({ editor, line }: Told): void => {
      const { id, end } = line('a', 'b');
      editor.edit((page) => withLook(withLine(page, [id], { start: end }), [id], { dash: [3, 3] }));
    };
    expect(changes(dashed, text)).toEqual(['- a -->|x| b', '+ a <-.->|x| b']);
  });
});

describe('what is new in a flowchart', () => {
  test('is the next shape with its line', () => {
    const next = ({ editor, commands, shape }: Told): void => {
      editor.select([shape('b').id]);
      commands.continue('s');
      editor.edit((page) => withText(page, editor.selection()[0] ?? '', richOf('領収書')));
    };
    expect(changes(next, 'graph TD\n  a --> b')).toEqual(['+ b --> n1[領収書]']);
  });
  test('is a shape that was put on it, or outside and joined to it, but not one beside it', () => {
    const add = ({ editor, commands, line, shape }: Told): void => {
      const { x = 0, y = 0 } = commands.told()?.box ?? {};
      const at = (right: number, down: number, name: string): Shape => ({
        ...newShape('rhombus', editor.layer(), {
          x: x + right,
          y: y + down,
          width: 80,
          height: 40,
        }),
        text: richOf(name),
      });
      const [on, far, alone] = [at(0, 0, 'On'), at(900, 0, 'Far'), at(900, 900, 'Alone')];
      const join = newLine(editor.layer(), endAt(far.id), endAt(shape('b').id), 'around');
      expect(line('a', 'b').parent).not.toBe(editor.layer());
      editor.edit((page) => inserted(page, [on, far, alone, join]));
    };
    expect(changes(add, 'graph TD\n  a --> b')).toEqual(['+ On{On}', '+ Far{Far} --> b']);
  });
  test('is a box with what lies in it', () => {
    const add = ({ editor, shape }: Told): void => {
      const box = { x: 0, y: 0, width: 300, height: 200 };
      const lane = { ...newShape('swimlane', editor.layer(), box), text: richOf('My money') };
      const pay = { ...newShape('rectangle', lane.id, box), text: richOf('Pay') };
      const line = newLine(editor.layer(), endAt(shape('b').id), endAt(pay.id), 'around');
      editor.edit((page) => inserted(page, [lane, pay, line]));
    };
    expect(changes(add, 'graph TD\n  a --> b')).toEqual([
      '+ subgraph n1 [My money]',
      '+ Pay',
      '+ end',
      '+ b --> Pay',
    ]);
  });
});

describe('forms, looks and groups of a flowchart', () => {
  test('a form by its brackets or by its name', () => {
    expect(changes(intoForm('Bill', { shape: 'cylinder' }))[1]).toContain('D[(Bill)]:::hot');
    expect(changes(intoForm('Bill', { shape: 'document' }))[1]).toContain(
      'D@{ shape: doc, label: "Bill" }:::hot',
    );
    const named = 'graph TD\n  a@{ shape: doc, label: "A, b" }';
    expect(changes(saying('A, b', 'C: d'), named)[1]).toBe('+ a@{ shape: doc, label: "C: d" }');
  });
  test('colors, where they were said or at the end', () => {
    const paint = ({ editor, line, shape }: Told): void => {
      const ids = [shape('Bill').id, shape('Take order').id];
      editor.edit((page) => withLook(page, ids, { fill: '#0f0' }));
      const lines = [line('In stock?', 'Wait').id, line('Bill', 'Out').id];
      editor.edit((page) => withLook(page, lines, { stroke: '#0f0' }));
    };
    expect(changes(paint)).toEqual([
      '- style A fill:#fff',
      '- linkStyle 3 stroke:red',
      '+ style A fill:#0f0',
      '+ linkStyle 3 stroke:#0f0',
      '+ style D fill:#0f0',
      '+ linkStyle 7 stroke:#0f0',
    ]);
  });
  test('a shape goes into a group and out of it', () => {
    const into = ({ editor, shape }: Told): void =>
      editor.edit((page) => rehomed(page, [shape('Bill').id], shape('Shipping').id));
    expect(changes(into)).toEqual(['+ D']);
    const out = ({ editor, shape }: Told): void =>
      editor.edit((page) => rehomed(page, [shape('Label').id], undefined));
    expect(changes(out).filter((line) => line.startsWith('+'))).toEqual([
      '+ C',
      '+ G((Out))',
      '+ linkStyle 0 stroke:blue',
      '+ F[[Label]]',
      '+ C --> F',
      '+ F --> G',
      // Mermaid takes only numbers of lines that stand above
      '+ linkStyle 7 stroke:blue',
    ]);
  });
  test('a group that has only a title gets a name when a line goes to it', () => {
    const join = ({ editor, shape }: Told): void => {
      const [from, to] = [endAt(shape('a').id), endAt(shape('My box').id)];
      editor.edit((page) => inserted(page, [newLine(editor.layer(), from, to, 'around')]));
    };
    expect(changes(join, 'graph TD\n  a\n  subgraph "My box"\n    b\n  end')).toEqual([
      '- subgraph "My box"',
      '+ subgraph n1 [My box]',
      '+ a --> n1',
    ]);
  });
});

describe('the text and the drawing, changed in turns', () => {
  test('shapes stay where they were put, and new ones come beside them', () => {
    const { editor, commands, shape, text } = told('graph TD\n  a --> b');
    const { id } = shape('b');
    editor.edit((page) =>
      patched(page, [id], (thing) =>
        thing.kind === 'shape' ? { ...thing, box: { ...thing.box, x: 400, y: 10 } } : thing,
      ),
    );
    editor.select([id]);
    commands.continue('e');
    const before = shape('b').box;
    commands.retell(`${text()}\n  b --> z[New]`);
    expect(shape('b').box).toMatchObject({ width: before.width, x: before.x, y: before.y });
    expect(shape('New').box.y).toBeGreaterThan(before.y);
    expect(shape('New').box.x).toBeGreaterThan(300);
  });
  test('any edits are told, and give the same drawing again', () => {
    randomEdits(({ page, text }) => {
      if (page.texts().length === 0) {
        expect(() => diagramFromText(text)).toThrow('nothing to draw');
        return;
      }
      const again = open(diagramFromText(text));
      expect(again.texts().toSorted()).toEqual(page.texts().toSorted());
      expect(again.joins().toSorted()).toEqual(page.joins().toSorted());
    });
  });
});
