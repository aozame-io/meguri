/** Words and signs of Mermaid that mean the same or nearly so. What each says was compared with Mermaid 13 itself. */
import { describe, expect, test } from 'bun:test';

import { axisText, DAY } from '../src/written/planDates';
import { ticksFor } from '../src/written/planTicks';
import { told } from './toldEditor';
import { forms, joins, lines } from './writtenThings';

const [NONE_OR_ONE, ONE, NONE_OR_MORE, ONE_OR_MORE] = [
  'ERzeroToOne',
  'ERmandOne',
  'ERzeroToMany',
  'ERoneToMany',
];
test.each([
  ['one or zero', NONE_OR_ONE],
  ['zero or one', NONE_OR_ONE],
  ['one or more', ONE_OR_MORE],
  ['one or many', ONE_OR_MORE],
  ['many(1)', ONE_OR_MORE],
  ['1+', ONE_OR_MORE],
  ['zero or more', NONE_OR_MORE],
  ['zero or many', NONE_OR_MORE],
  ['many(0)', NONE_OR_MORE],
  ['0+', NONE_OR_MORE],
  ['only one', ONE],
  ['1', ONE],
])('entities: %s on either side', (word, head) => {
  const [line, other] = lines(`erDiagram\n  A ${word} to only one B : x\n  A 1 to ${word} B : y`);
  expect([line?.start.head, line?.end.head]).toEqual([head, ONE]);
  expect([other?.start.head, other?.end.head]).toEqual([ONE, head]);
});

describe('classes', () => {
  const LEFT = ['<|', '|>', '*', 'o', '<', '>', '()'];
  test.each(LEFT)('%s stands on either side of a line, and on both', (sign) => {
    const of = (text: string) => lines(`classDiagram\n  ${text}`)[0];
    const [start, end, both] = [
      of(`A ${sign}-- B`),
      of(`A --${sign} B`),
      of(`A ${sign}..${sign} B`),
    ];
    expect(start?.start.head).not.toBe('none');
    expect(start?.end.head).toBe('none');
    expect(end?.start.head).toBe('none');
    expect(end?.end).toEqual(start?.start as never);
    expect([both?.start, both?.end]).toEqual([start?.start, start?.start] as never);
    expect(both?.look.dash).toHaveLength(2);
  });
  test('a name can begin with an o', () => {
    expect(joins('classDiagram\n  A --other : x')).toEqual(['A [x] other']);
  });
});

describe('flowcharts', () => {
  test('brackets that lean go to the nearest that closes them, whatever comes later', () => {
    const text = `flowchart LR
  A[/one\\] --> B["two"]
  B --> C[/three/]
  D[\\four/] --> E["five"]
  E --> F[\\six\\]`;
    expect(forms(text)).toEqual([
      'trapezoid one',
      'rectangle two',
      'parallelogram three',
      'manualOperation four',
      'rectangle five',
      'parallelogram six',
    ]);
    expect(joins(text)).toHaveLength(4);
  });
  test('a text in quotes can have brackets and lines in it', () => {
    expect(forms('flowchart LR\n  A[/"one ] /] x"\\]')).toEqual(['trapezoid one ] /] x']);
  });
});

describe('the scale over a Gantt chart', () => {
  const time = Date.UTC(2025, 2, 5, 15, 4, 9, 7);
  test.each([
    ['%Y %y %m %d', '2025 25 03 05'],
    ['%b %B %-d %e', 'Mar March 5  5'],
    ['%a %A %u %w', 'Wed Wednesday 3 3'],
    ['%j %U %W %q', '064 09 09 1'],
    ['%H %I %M %S %L %p', '15 03 04 09 007 PM'],
    ['100%% %!', '100% %!'],
  ])('%s', (format, said) => expect(axisText(format, time)).toBe(said));
  const day = (month: number, date: number): number => Date.UTC(2025, month - 1, date);
  const labels = (every: string | undefined, to: number, wide: number): string[] =>
    ticksFor({ from: day(1, 6), to }, wide / DAY, { axis: '%m/%d', every }).map(
      ({ label }) => label,
    );
  test('goes by what the text asks for, where that can be told apart', () => {
    expect(labels('1week', day(1, 27), 20)).toEqual(['01/06', '01/12', '01/19', '01/26']);
    expect(labels('1month', day(4, 2), 2)).toEqual(['01/06', '02/01', '03/01', '04/01']);
    expect(labels('2day', day(1, 11), 6)).toEqual(['01/06', '01/08', '01/10']);
    // A step of 11 pixels is too narrow, and one of 64 is taken
    expect(labels('1day', day(1, 20), 11)).toEqual(['01/06', '01/12', '01/19']);
  });
  test('takes a step that a date has room on', () => {
    expect(labels(undefined, day(1, 9), 64)).toEqual(['01/06', '01/07', '01/08']);
    expect(labels(undefined, day(1, 9), 63)).toHaveLength(2);
    expect(labels(undefined, day(7, 1), 1)).toEqual(['01/06', '04/01']);
  });
});

test('the days without work are those that the text says', () => {
  const wide = (rule: string): number => {
    const all = told(
      `gantt\n  dateFormat YYYY-MM-DD\n  excludes weekends\n${rule}  A :a, 2025-01-07, 2d\n  B :b, 2025-01-10, 1d`,
    );
    return Math.round((10 * all.shape('B').box.width) / all.shape('A').box.width);
  };
  // A day of work on a Friday ends when the next one begins: on Monday, on Sunday, and on Tuesday
  expect(wide('')).toBe(15);
  expect(wide('  weekend friday\n')).toBe(10);
  expect(wide('  excludes monday\n')).toBe(20);
});

test('a class in one line keeps that line when another gets a member', () => {
  const text = 'classDiagram\n  class A { +int x }\n  class B {\n    +int y\n  }';
  const all = told(text);
  all.editor.select([all.shape('+int y').id]);
  all.commands.changeColumn({ name: 'z' });
  expect(all.text().split('\n')[1]).toBe('  class A { +int x }');
});
