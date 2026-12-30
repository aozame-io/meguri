/** What a lane is drawn as: its title, the rest below or beside it, and the line around both. */
import { expect, test } from 'bun:test';

import { laneMarks } from '../src/draw/laneMarks';
import { newShape } from '../src/file/fresh';
import type { Shape } from '../src/model';
import { thingId } from './ids';

const pen = { stroke: '#112233' };
type Change = Partial<Omit<Shape, 'look'>> & { look?: Partial<Shape['look']>; onSide?: boolean };
const marksOf = ({ look, onSide = false, ...change }: Change, live = false) => {
  const made = newShape('swimlane', thingId('1'), { x: 30, y: 40, width: 200, height: 100 });
  const shape: Shape = {
    ...made,
    params: { startSize: 20 },
    ...change,
    look: { ...made.look, rounded: false, body: '#eeeeee', ...look },
    textLook: { ...made.textLook, sideways: onSide },
  };
  return laneMarks({ shape, box: shape.box, rotation: 0 }, { fill: '#ffee00', pen, live });
};
const forms = (change: Change): unknown[] => marksOf(change).map(({ attrs }) => attrs['d']);

test('the body lies below the title, and the line goes around both', () => {
  expect(forms({})).toEqual([
    'M0 20L0 100L200 100L200 20Z',
    'M0 20L0 0L200 0L200 20Z',
    'M0 0L200 0L200 100L0 100Z',
  ]);
  expect(marksOf({}).map(({ attrs }) => [attrs['fill'], attrs['stroke']])).toEqual([
    ['#eeeeee', undefined],
    ['#ffee00', undefined],
    ['none', '#112233'],
  ]);
});
test('or beside a title on the left', () => {
  expect(forms({ onSide: true })).toEqual([
    'M20 0L200 0L200 100L20 100Z',
    'M20 0L0 0L0 100L20 100Z',
    'M0 0L200 0L200 100L0 100Z',
  ]);
});
test('one without a color for its body has none', () => {
  expect(forms({ look: { body: undefined } })).toHaveLength(2);
});
test('a title takes all of the lane, or nothing of it', () => {
  const all = 'M0 0L200 0L200 100L0 100Z';
  expect(forms({ params: { startSize: 300 } })[1]).toBe(all);
  // As high as the lane is not as wide as it
  expect(forms({ params: { startSize: 100 }, onSide: true })[1]).toBe('M100 0L0 0L0 100L100 100Z');
  expect(forms({ params: { startSize: 300 }, onSide: true })[1]).toBe(all);
  expect(forms({ params: { startSize: 0 } })[0]).toBe(all);
});
test('only the corners of the lane are round, not those between the title and the body', () => {
  const params = { startSize: 20, absoluteArcSize: 1, arcSize: 10 };
  // A radius of 5, whose curve bends 2.24 from the corner
  expect(forms({ params, look: { rounded: true } })).toEqual([
    'M0 20L0 95C0 97.76 2.24 100 5 100L195 100C197.76 100 200 97.76 200 95L200 20Z',
    'M0 20L0 5C0 2.24 2.24 0 5 0L195 0C197.76 0 200 2.24 200 5L200 20Z',
    'M0 5C0 2.24 2.24 0 5 0L195 0C197.76 0 200 2.24 200 5L200 95C200 97.76 197.76 100 195 100L5 100C2.24 100 0 97.76 0 95Z',
  ]);
});
test('a press means the title or the line, and in the body what lies there', () => {
  const hits = (live: boolean): unknown[] =>
    marksOf({}, live).map(({ attrs }) => attrs['pointer-events']);
  expect(hits(true)).toEqual(['none', 'all', 'stroke']);
  expect(hits(false)).toEqual([undefined, undefined, undefined]);
});
