/** What is changed in the drawing of a database, a class or a state diagram, as its text says it. */
import { describe, expect, test } from 'bun:test';

import { inserted, removed, withLine, withText } from '../src/editor/edits';
import { newLine } from '../src/file/fresh';
import { writeMermaid } from '../src/file/mermaid';
import { arrowOf } from '../src/looks';
import { endAt, NO_ARROW, richOf } from '../src/model';
import { CLASSES, ENTITIES, STATES, tableEdits } from './tableEdits';
import { told, type Told } from './toldEditor';

/** The lines that a change takes from the text (`-`), and those that it puts there (`+`). */
function changes(text: string, change: (all: Told) => void): string[] {
  const all = told(text);
  change(all);
  const [before, after] = [text.split('\n'), all.text().split('\n')];
  const only = (own: readonly string[], others: readonly string[], sign: string): string[] =>
    own.filter((line) => !others.includes(line)).map((line) => `${sign} ${line.trim()}`);
  return [...only(before, after, '-'), ...only(after, before, '+')];
}
const saying =
  (from: string, to: string) =>
  ({ editor, shape }: Told): void => {
    editor.edit((page) => withText(page, shape(from).id, richOf(to)));
  };
const without =
  (name: string) =>
  ({ editor, shape }: Told): void => {
    editor.edit((page) => removed(page, [shape(name).id]));
  };
const joining =
  (from: string, to: string) =>
  ({ editor, shape }: Told): void => {
    const [a, b] = [endAt(shape(from).id), endAt(shape(to).id)];
    editor.edit((page) => inserted(page, [newLine(editor.layer(), a, b, 'around')]));
  };
const [ER = '', CLASS = '', STATE = ''] = [ENTITIES[0], CLASSES[0], STATES[0]];

test.each([...ENTITIES, ...CLASSES, ...STATES])('nothing is written anew in %j', (text) => {
  expect(changes(text, () => undefined)).toEqual([]);
});

describe('a database', () => {
  test('rows', () => {
    expect(changes(ER, saying('age: int', 'age: bigint'))).toEqual(['- int age', '+ bigint age']);
    expect(changes(ER, without('age: int'))).toEqual(['- int age']);
  });
  test('a table has its new name everywhere', () => {
    expect(changes(ER, saying('CUSTOMER', 'Client'))).toEqual([
      '- CUSTOMER ||--o{ ORDER : places',
      '- CUSTOMER {',
      '+ Client ||--o{ ORDER : places',
      '+ Client {',
    ]);
    expect(changes(ER, saying('An A', 'The "A"'))).toEqual([
      '- a["An A"]',
      '+ a["The #quot;A#quot;"]',
    ]);
  });
  test('lines, with how many there are', () => {
    expect(changes(ER, joining('An A', 'ORDER'))).toEqual(['+ a ||--|| ORDER : " "']);
    const many = arrowOf('ERzeroToMany', NO_ARROW);
    expect(
      changes(ER, ({ editor, line }) => {
        const { id } = line('CUSTOMER', 'ORDER');
        editor.edit((page) => withLine(page, [id], { start: many }));
      }),
    ).toEqual(['- CUSTOMER ||--o{ ORDER : places', '+ CUSTOMER }o--o{ ORDER : places']);
  });
});

describe('classes', () => {
  test('members', () => {
    expect(changes(CLASS, saying('+int age', '+long age'))).toEqual(['- +int age', '+ +long age']);
    expect(changes(CLASS, saying('+quack()', '+quack(int times)'))).toEqual([
      '- Duck : +quack()',
      '+ Duck : +quack(int times)',
    ]);
  });
  test('what stands above the name', () => {
    expect(changes(CLASS, saying('«interface»\nAnimal', '«abstract»\nAnimal'))).toEqual([
      '- <<interface>>',
      '+ <<abstract>>',
    ]);
  });
  test('notes', () => {
    expect(changes(CLASS, saying('It can fly', 'It swims'))).toEqual([
      '- note for Duck "It can fly"',
      '+ note for Duck "It swims"',
    ]);
  });
});

describe('states', () => {
  test('names and lines', () => {
    expect(changes(STATE, saying('Still', 'Resting'))).toEqual([
      '- [*] --> Still',
      '- Still --> Moving : go',
      '- Moving --> Still',
      '- note right of Still : Quiet',
      '+ [*] --> Resting',
      '+ Resting --> Moving : go',
      '+ Moving --> Resting',
      '+ note right of Resting : Quiet',
    ]);
    expect(changes(STATE, joining('Moving', 'It is well'))).toEqual(['+ Moving --> Good']);
  });
  test('a state goes with its lines, and with where all begins', () => {
    expect(changes(STATE, without('Still'))).toEqual([
      '- [*] --> Still',
      '- Still --> Moving : go',
      '- Moving --> Still',
      '- note right of Still : Quiet',
    ]);
  });
});

test.each([
  ['diamondThin', 'A --* B'],
  ['blockThinHollow', 'A --|> B'],
  ['openThin', 'A --> B'],
  ['dash', 'A --> B'],
])('a %s becomes the nearest end that classes have', (key, line) => {
  const all = told('classDiagram\n  A --o B');
  const ids = all.lines().map(({ id }) => id);
  all.editor.edit((page) => withLine(page, ids, { end: arrowOf(key, NO_ARROW) }));
  expect(all.text()).toBe(`classDiagram\n  ${line}`);
});

test.each([
  ['a database', ENTITIES],
  ['classes', CLASSES],
  ['states', STATES],
])('any edits of %s are told, and are read as they were drawn', (_, texts) => {
  tableEdits(texts, ({ page, text }) => {
    // It would be written as a flowchart if the text could not be checked against the drawing
    expect(writeMermaid(page.editor.diagram()).trim()).toBe(text.trim());
  });
});
