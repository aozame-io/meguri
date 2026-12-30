import { expect, test } from 'bun:test';

import { routeOf } from '../src/lines/route';
import { group, lineAt, connector, preset, slideWith, solid, sp } from './deckSamples';
import { thingId } from './ids';

/** Two boxes with 100 between them, the second one lower by 60. */
const BOXES = [
  sp(2, { box: [0, 0, 100, 40], form: preset('rect') }),
  sp(3, { box: [200, 60, 100, 40], form: preset('rect') }),
].join('');
const TIES = '<a:stCxn id="2" idx="3"/><a:endCxn id="3" idx="1"/>';

test('a line goes from corner to corner of its box, however that is mirrored and turned', async () => {
  const endsOf = async (turn: string) => {
    const page = await slideWith(connector(4, [10, 20, 100, 50], { turn }));
    const { from, to } = lineAt(page, 's4');
    return [from.point, to.point].map((point) => [
      Math.round(point?.x ?? 0),
      Math.round(point?.y ?? 0),
    ]);
  };
  expect(await endsOf('')).toEqual([
    [10, 20],
    [110, 70],
  ]);
  expect(await endsOf('flipH="1"')).toEqual([
    [110, 20],
    [10, 70],
  ]);
  expect(await endsOf('flipV="1"')).toEqual([
    [10, 70],
    [110, 20],
  ]);
  expect(await endsOf('rot="10800000"')).toEqual([
    [110, 70],
    [10, 20],
  ]);
});
test('a tied line stays tied, at the place where it meets the shape', async () => {
  const page = await slideWith(BOXES + connector(4, [100, 20, 100, 60], { ties: TIES }));
  const { from, to } = lineAt(page, 's4');
  expect(from).toMatchObject({ thing: 's2', at: { x: 1, y: 0.5 } });
  expect(to).toMatchObject({ thing: 's3', at: { x: 0, y: 0.5 } });
});
test('a line that does not reach the shape stays where the file shows it', async () => {
  const page = await slideWith(BOXES + connector(4, [130, 20, 70, 60], { ties: TIES }));
  const { from, to } = lineAt(page, 's4');
  expect(from).toMatchObject({ thing: undefined, point: { x: 130, y: 20 } });
  expect(to.thing).toBe(thingId('s3'));
});
test('one that is tied to nothing on the slide is loose', async () => {
  const page = await slideWith(
    connector(4, [0, 0, 10, 10], { ties: '<a:stCxn id="77" idx="0"/>' }),
  );
  expect(lineAt(page, 's4').from.thing).toBeUndefined();
});
test('a line in a group is tied to a shape outside of it', async () => {
  const inner = connector(5, [50, 10, 50, 30], { ties: '<a:endCxn id="3" idx="1"/>' });
  const page = await slideWith(BOXES + group(4, [100, 20, 100, 60], [0, 0, 100, 40], inner));
  const { parent, to } = lineAt(page, 's5');
  expect(parent).toBe(thingId('s4'));
  expect(to).toMatchObject({ thing: 's3', at: { x: 0, y: 0.5 } });
});

test('a line with its corner in the middle finds its way by itself', async () => {
  const form = preset('bentConnector3', { adj1: 50_000 });
  const page = await slideWith(BOXES + connector(4, [100, 20, 100, 60], { form, ties: TIES }));
  expect(lineAt(page, 's4')).toMatchObject({ via: [], route: 'orthogonal' });
});
test('a line with its corner elsewhere keeps it', async () => {
  const form = preset('bentConnector3', { adj1: 20_000 });
  const page = await slideWith(connector(4, [100, 20, 100, 60], { form }));
  expect(lineAt(page, 's4').via).toEqual([
    { x: 120, y: 20 },
    { x: 120, y: 80 },
  ]);
});
test('a line around one corner goes there by itself', async () => {
  const form = preset('bentConnector2');
  const page = await slideWith(connector(4, [0, 0, 100, 60], { form }));
  const line = lineAt(page, 's4');
  expect(line.via).toEqual([]);
  expect(routeOf(line, () => undefined)).toEqual([
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 60 },
  ]);
});
test('a round line is round', async () => {
  const form = preset('curvedConnector3', { adj1: 50_000 });
  const page = await slideWith(connector(4, [0, 0, 100, 60], { form }));
  expect(lineAt(page, 's4')).toMatchObject({ curved: true, via: [{ x: 50 }, { x: 50 }] });
});
test('its signs, color, width and dashes', async () => {
  const look = `<a:ln w="19050">${solid('accent2')}<a:prstDash val="sysDot"/><a:headEnd type="oval"/><a:tailEnd type="triangle"/></a:ln>`;
  const page = await slideWith(connector(4, [0, 0, 100, 60], { look }));
  expect(lineAt(page, 's4')).toMatchObject({
    look: { stroke: '#00aa00', strokeWidth: 2, dash: [1, 1] },
    styled: { stroke: 'theme-accent2' },
    start: { head: 'oval', filled: true },
    end: { head: 'block', filled: true },
  });
  const open = `<a:ln w="9525">${solid('000000')}<a:tailEnd type="arrow" w="lg" len="lg"/></a:ln>`;
  const other = await slideWith(connector(4, [0, 0, 100, 60], { look: open }));
  const { start, end } = lineAt(other, 's4');
  expect(start.head).toBe('none');
  expect(end).toMatchObject({ head: 'open', filled: false });
});
test('a line that was drawn as a shape is a line', async () => {
  const page = await slideWith(sp(4, { box: [0, 0, 100, 0], form: preset('line') }));
  expect(lineAt(page, 's4').to.point).toEqual({ x: 100, y: 0 });
});
