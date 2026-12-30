/** Lines that would lie on each other go beside each other, where there is room. */
import { describe, expect, test } from 'bun:test';

import { sceneOf } from '../src/draw/scene';
import { guessed } from '../src/draw/text';
import { writeOwn } from '../src/file/ownWrite';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { diagramFromText, readDiagram, type Diagram } from '../src/index';
import { shiftedBy } from '../src/lines/shifts';
import type { Line } from '../src/model';
import { told } from './toldEditor';

/** Two on the left are each joined with all on the right: they turn in the same gap. */
const BUSY = `flowchart LR
  a --> x & y & z
  b --> x & y & z`;
const linesOf = ({ pages }: Diagram): Line[] =>
  (pages[0]?.things ?? []).filter((thing): thing is Line => thing.kind === 'line');
/** Where the pieces that go up and down are, and from where to where. */
const uprights = (diagram: Diagram): (readonly [x: number, from: number, to: number])[] => {
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  return [...sceneOf(page, { measure: guessed, live: false }).lines.values()].flatMap(
    ({ points }) =>
      points.slice(1).flatMap((point, i) => {
        const from = points[i];
        return from === undefined || Math.abs(from.x - point.x) > 0.01
          ? []
          : [[point.x, Math.min(from.y, point.y), Math.max(from.y, point.y)] as const];
      }),
  );
};
const meetings = (diagram: Diagram): number => {
  const all = uprights(diagram);
  return all.flatMap(([x, from, to], i) =>
    all
      .slice(i + 1)
      .filter(
        ([other, start, end]) =>
          Math.abs(other - x) < 7 && Math.min(to, end) - Math.max(from, start) > 1,
      ),
  ).length;
};

test('lines in the same gap do not lie on each other', () => {
  const diagram = diagramFromText(BUSY);
  expect(linesOf(diagram).some(({ shifts }) => shifts !== undefined)).toBe(true);
  expect(meetings(diagram)).toBe(0);
  const [page] = diagram.pages;
  if (page === undefined) throw new Error('no page');
  const things = page.things.map((thing) =>
    thing.kind === 'line' ? { ...thing, shifts: undefined } : thing,
  );
  expect(meetings({ ...diagram, pages: [{ ...page, things }] })).toBeGreaterThan(0);
});
test('both forms of files keep that', async () => {
  const diagram = diagramFromText(BUSY);
  const kept = linesOf(diagram).map(({ shifts }) => shifts);
  const own = await readDiagram(writeOwn(diagram));
  expect(linesOf(own).map(({ shifts }) => shifts)).toEqual(kept);
  const drawio = await readDrawio(writeDrawio(diagram));
  expect(linesOf(drawio).map(({ shifts }) => shifts)).toEqual(kept);
});
test('a line that is alone after its text was changed has no shift any more', () => {
  const { editor, commands, lines } = told(BUSY);
  expect(lines().some(({ shifts }) => shifts !== undefined)).toBe(true);
  editor.select(
    editor.page().things.flatMap(({ id, told: one }) => (one?.text === undefined ? [] : [id])),
  );
  commands.retell('flowchart LR\n  a --> x');
  expect(lines().map(({ shifts }) => shifts)).toEqual([undefined]);
});

describe('one piece of a way', () => {
  const way = [
    { x: 0, y: 0 },
    { x: 50, y: 0 },
    { x: 50, y: 90 },
    { x: 100, y: 90 },
  ];
  const xs = (by: number, isFree = true): number[] =>
    shiftedBy(way, [by], () => (isFree ? [] : [{ x: 0, y: 0, width: 1, height: 1 }])).map(
      ({ x }) => x,
    );
  test('goes to the side with its ends where they are', () => {
    expect(xs(16)).toEqual([0, 66, 66, 100]);
  });
  test('stays where it would come too near to an end, or to a shape', () => {
    expect(xs(45)).toEqual([0, 50, 50, 100]);
    expect(xs(16, false)).toEqual([0, 50, 50, 100]);
  });
});
