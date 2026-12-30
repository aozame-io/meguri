/** Mind maps and work breakdowns of PlantUML. */
import { describe, expect, test } from 'bun:test';

import { Color, sure } from '../src/brands';
import { readDiagram } from '../src/file/open';
import { plain } from '../src/model';
import { failing, joins, lines, named, shapes } from './writtenThings';

const mind = (text: string): string => `@startmindmap\n${text}\n@endmindmap\n`;
const wbs = (text: string): string => `@startwbs\n${text}\n@endwbs\n`;
const boxOf = (text: string, name: string) => named(shapes(text), name).box;

describe('mind maps', () => {
  const text = mind('* Trip\n** Train\n*** Tickets\n** Hotel');
  test('the number of signs says what comes from what', () => {
    expect(joins(text)).toEqual(['Trip [] Train', 'Train [] Tickets', 'Trip [] Hotel']);
    expect(shapes(text).every(({ look }) => look.rounded)).toBe(true);
  });
  test('the first one stands between the others, and the lines are curved', () => {
    const [trip, train, hotel] = ['Trip', 'Train', 'Hotel'].map((name) => boxOf(text, name).x);
    expect(Math.min(train ?? 0, hotel ?? 0)).toBeLessThan(trip ?? 0);
    expect(Math.max(train ?? 0, hotel ?? 0)).toBeGreaterThan(trip ?? 0);
    expect(lines(text).every(({ curved }) => curved)).toBe(true);
  });
  test('signs for the sides, and those of Markdown', () => {
    const wanted = ['a [] b', 'a [] c'];
    expect(joins(mind('+ a\n++ b\n-- c'))).toEqual(wanted);
    expect(joins(mind('# a\n## b\n## c'))).toEqual(wanted);
    expect(joins(mind('* a\n** b\nleft side\n** c'))).toEqual(wanted);
  });
  test('with one sign in each line the spaces count, and tabs too', () => {
    expect(joins(mind('* a\n  * b\n    * c\n  * d'))).toEqual(['a [] b', 'b [] c', 'a [] d']);
    expect(joins(mind('* a\n\t* b\n\t\t* c'))).toEqual(['a [] b', 'b [] c']);
  });
  test('two maps in one text stand beside each other', () => {
    const two = mind('* a\n** b\n* c\n** d');
    expect(joins(two)).toEqual(['a [] b', 'c [] d']);
    const [a, c] = [boxOf(two, 'a'), boxOf(two, 'c')];
    expect(a.x === c.x && a.y === c.y).toBe(false);
  });
  test('colors, and those without a box', () => {
    const all = shapes(mind('*[#Orange] a\n**[#FFBBCC] b\n**_ c\n***[#lightgreen]_ d'));
    expect(named(all, 'a').look.fill).toBe(sure(Color, 'orange'));
    expect(named(all, 'b').look.fill).toBe('#FFBBCC');
    expect(named(all, 'c').look).toMatchObject({ fill: undefined, stroke: undefined });
    expect(named(all, 'd').look.stroke).toBeUndefined();
  });
  test('a text over several lines', () => {
    const long = mind('* a\n**:one\ntwo\nthree;\n** b');
    expect(shapes(long).map((one) => plain(one.text))).toEqual(['a', 'one\ntwo\nthree', 'b']);
    expect(joins(long)).toHaveLength(2);
  });
  test('marks, classes, comments, titles and styles are left out', () => {
    const styled = mind(`title The plan
      <style>
      mindmapDiagram { node { BackgroundColor red } }
      </style>
      ' not this
      * **a** <<big>>
      ** //b//
      caption Below`);
    expect(joins(styled)).toEqual(['a [] b']);
  });
  test('the same words can stand twice', () => {
    expect(joins(mind('* a\n** b\n*** x\n** c\n*** x'))).toEqual([
      'a [] b',
      'b [] x',
      'a [] c',
      'c [] x',
    ]);
  });
  test('what cannot be read is told with its line', () => {
    expect(failing(mind('* a\n** b\nwhat is this')).line).toBe(4);
    expect(failing(mind('* a\n**:one\ntwo;\nwhat')).line).toBe(5);
    expect(failing(mind('')).message).toContain('nothing to draw');
  });
});

describe('work breakdowns', () => {
  const text = wbs('* House\n** Plan\n*** Draw\n*** Ask\n**< Build');
  test('all stands below what it is a part of', () => {
    expect(joins(text)).toEqual(['House [] Plan', 'Plan [] Draw', 'Plan [] Ask', 'House [] Build']);
    const [house, plan, draw, ask, build] = ['House', 'Plan', 'Draw', 'Ask', 'Build'].map((name) =>
      boxOf(text, name),
    );
    expect(plan?.y).toBeGreaterThan(house?.y ?? 0);
    expect(build?.y).toBe(plan?.y ?? 0);
    expect(draw?.y).toBeGreaterThan(plan?.y ?? 0);
    // The last ones hang one under the other
    expect(ask?.y).toBeGreaterThan(draw?.y ?? 0);
    expect(ask?.x).toBe(draw?.x ?? 0);
  });
  test('a line leaves from below, also to one that stands a little to the left', () => {
    const deep = wbs('* House\n** Build\n*** Walls\n**** Bricks\n**** Wood\n*** Roof');
    expect(lines(deep).map(({ from }) => from.at)).toEqual(
      lines(deep).map(() => ({ x: 0.5, y: 1 })),
    );
  });
  test('the lines are straight, and go into the side of what hangs', () => {
    const all = lines(text);
    expect(all.some(({ curved }) => curved)).toBe(false);
    expect(all[1]?.to.at).toEqual({ x: 0, y: 0.5 });
    expect(all[0]?.to.at).toEqual({ x: 0.5, y: 0 });
  });
});

describe('files', () => {
  test('each kind becomes a page with its name', async () => {
    const file = `@startuml Talk
A -> B : hi
@enduml
@startmindmap
* a
** b
@endmindmap
@startwbs "The work"
* c
@endwbs
`;
    const { pages } = await readDiagram(file);
    expect(pages.map(({ name }) => name)).toEqual(['Talk', 'Page-2', 'The work']);
  });
  test('a code block of a Markdown text', () => {
    expect(joins('```plantuml\n@startmindmap\n* a\n** b\n@endmindmap\n```')).toEqual(['a [] b']);
  });
});
