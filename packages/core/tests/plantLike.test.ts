/** What the real PlantUML draws, and was refused or left out here: found by reading the same texts with both. */
import { describe, expect, test } from 'bun:test';

import { cleaned } from '../src/plant/cleaned';
import { readGantt } from '../src/plant/gantt';
import { forms, joins, named, shapes, uml } from './writtenThings';

const DAY = 86_400_000;
/** The first and the last day of each bar, as the real one tells them. */
const daysOf = (text: string): string[] => {
  const { start = 0, bars } = readGantt(cleaned(`@startgantt\n${text}\n@endgantt`));
  const said = (day: number): string => new Date(start + day * DAY).toISOString().slice(5, 10);
  return bars.map(
    ({ label, from, to, isMilestone }) =>
      `${label} ${said(from)} ${said(isMilestone ? from : to - 1)}`,
  );
};

describe('sequence diagrams', () => {
  const numbered = (how: string): string[] =>
    joins(uml(`${how}\nA -> B : x\nautonumber stop\nA -> B : y\nautonumber resume\nA -> B : z`));
  test.each([
    ['autonumber', '1.', '2.'],
    ['autonumber 10 5', '10.', '15.'],
    ['autonumber 1.1', '1.1.', '1.2.'],
    ['autonumber "<b>[000]"', '[001]', '[002]'],
  ])('%s', (how, first, second) => {
    expect(numbered(how)).toEqual([`A [${first} x] B`, 'A [y] B', `A [${second} z] B`]);
  });
  test('a number of several parts goes on in the part that is named', () => {
    const text = uml(`autonumber 1.1.1
      A -> B : a
      A -> B : b
      autonumber inc A
      A -> B : c
      autonumber inc B
      A -> B : d`);
    expect(joins(text)).toEqual([
      'A [1.1.1. a] B',
      'A [1.1.2. b] B',
      'A [2.1.1. c] B',
      'A [2.2.1. d] B',
    ]);
  });
  test('players with a sign, and one that is named by a message', () => {
    expect(
      forms(uml(`participant Bob <<(C,#ADD1B2) human>>\nBob -> "The shop" as S : hi`)),
    ).toEqual(['umlLifeline «human»\nBob', 'umlLifeline The shop']);
  });
  test('slanted messages, and how long it takes between two', () => {
    const text = uml(`{start} A ->(10) B : tea
      {end} B -> A : back
      {start} <-> {end} : took`);
    expect(joins(text)).toEqual(['A [tea] B', 'B [back] A']);
    expect(named(shapes(text), 'took')).toBeDefined();
  });
  test('frames of a part, and ways with a color', () => {
    const text = uml(`partition "All of it"
        alt yes
          A -> B : x
        else #pink no
          A -> B : y
        end
      end`);
    expect(joins(text)).toEqual(['A [x] B', 'A [y] B']);
  });
  test('players are at work by themselves', () => {
    const bars = (text: string): number =>
      shapes(uml(text)).filter(({ shape }) => shape === 'rectangle').length;
    const calls = 'A -> B : x\nB --> A : y';
    expect(bars(`autoactivate on\n${calls}`)).toBeGreaterThan(bars(calls));
    expect(bars(`autoactivate on\nautoactivate off\n${calls}`)).toBe(bars(calls));
  });
});

describe('things and their lines', () => {
  test('texts of several lines', () => {
    expect(forms(uml(`node a [\none\ntwo\n]\nusecase b as "three\nfour"\na --> b`))).toEqual([
      'cube one\ntwo',
      'ellipse three\nfour',
    ]);
  });
  test('a sign before the short name, and tags', () => {
    expect(joins(uml(`agent "The one" <<z>> as a\nagent b $tag\na --> b`))).toHaveLength(1);
  });
  test('names with the package that holds them', () => {
    const text = uml(`package pack {\nclass A\n}\nclass B\npack.A --> B`);
    expect(joins(text)).toEqual(['A [] B']);
    expect(forms(text).filter((form) => form.endsWith('A'))).toHaveLength(1);
  });
  test('sockets and lollipops', () => {
    const text = uml(`component a\ncomponent b\na -(0- b\na -(0)- b\na 0)-- b\na --( b`);
    expect(joins(text)).toHaveLength(4);
  });
  test('ports', () => {
    const text = uml(`component c {\nportin i\nportout o\nport p\n}\ni --> o`);
    expect(joins(text)).toHaveLength(1);
  });
  test('a row of a map leads to something', () => {
    expect(
      joins(uml(`object London\nmap Cities {\nUK *--> London\nUS => Washington\n}`)),
    ).toHaveLength(1);
  });
});

describe('activities', () => {
  test('going on at a label', () => {
    const text = uml(`start
      label again
      :try;
      if (ok?) then (yes)
        :done;
        stop
      else (no)
        goto again
      endif`);
    expect(joins(text)).toContain('ok? [no] try');
  });
  test('in the old way, a question behind an arrow', () => {
    const text = uml(`(*) --> "A"
      if "C?" then
        --> [yes] "B"
      else
        -->[no] if "D?" then
          --> "E"
        else
          --> "F"
        endif
      endif`);
    expect(joins(text)).toContain('C? [no] D?');
    expect(joins(text)).toContain('D? [] F');
  });
});

// The days are those in the list that the real one draws beside the bars
describe('plans', () => {
  test('dates in words, weeks, and what follows', () => {
    expect(
      daysOf(`Project starts the 1st of march 2021
        [A] lasts 4 days
        [A] -> [B]
        [B] lasts 1 week
        [M] happens 2021-04-01`),
    ).toEqual(['A 03-01 03-04', 'B 03-05 03-11', 'M 04-01 04-01']);
  });
  test('closed days, and one of them that is open', () => {
    const days = (more: string): string[] =>
      daysOf(
        `Project starts 2021-03-05\nsaturday are closed\nsunday are closed\n${more}[A] lasts 3 days`,
      );
    expect(days('')).toEqual(['A 03-05 03-09']);
    expect(days('2021-03-06 is open\n')).toEqual(['A 03-05 03-08']);
    expect(days('2021-03-08 to 2021-03-09 is closed\n')).toEqual(['A 03-05 03-11']);
  });
  test('several people', () => {
    expect(daysOf('Project starts 2021-03-01\n[A] on {Ann} {Bob:50%} lasts 3 days')).toHaveLength(
      1,
    );
  });
});
