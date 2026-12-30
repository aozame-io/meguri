/**
 * New things. They are read from the cell that draw.io itself would make for them, so that one drawn here
 * and one drawn there look the same, in both programs.
 */
import { ThingId, sure } from '../brands';
import type { Box } from '../canvas/geometry';
import { newId } from '../id';
import type { Diagram, End, Kept, Line, Page, Shape, Thing } from '../model';
import { LINE_STYLE, styleOfNew } from './names';
import { readCell } from './readCell';
import { el } from './xml';

/** The cell a new thing begins as: writing changes it as it changes one from a file. */
export function blank(
  thing: Pick<Thing, 'kind'> & { shape?: string; placed?: Shape['placed'] },
): Kept {
  if (thing.kind === 'layer') return { cell: el('mxCell', {}), around: undefined };
  const isShape = thing.kind === 'shape';
  const geometry = el('mxGeometry', {
    ...(isShape && thing.placed === undefined ? {} : { relative: '1' }),
    as: 'geometry',
  });
  const attrs = isShape
    ? { style: styleOfNew(thing.shape ?? 'rectangle'), vertex: '1' }
    : { style: LINE_STYLE, edge: '1' };
  return { cell: el('mxCell', attrs, [geometry]), around: undefined };
}

/** What a page of our own is written into. */
export const BLANK_PAGE: NonNullable<Page['kept']> = {
  page: el('diagram', {}),
  model: el('mxGraphModel', {
    grid: '1',
    gridSize: '10',
    guides: '1',
    tooltips: '1',
    connect: '1',
    arrows: '1',
    fold: '1',
    page: '0',
    pageScale: '1',
    pageWidth: '827',
    pageHeight: '1169',
    math: '0',
    shadow: '0',
  }),
  root: undefined,
};

/** What the forms begin as. A text makes hundreds of the same ones, again after every change. */
const begun = new Map<string, Thing>();
function begunAs(shape: string): Thing {
  const thing = begun.get(shape) ?? readCell(blank({ kind: 'shape', shape }));
  // There are not many forms, but a file can name any
  if (begun.size < 500) begun.set(shape, thing);
  return thing;
}
export function newShape(shape: string, parent: ThingId, box: Box): Shape {
  const thing = begunAs(shape);
  if (thing.kind !== 'shape') throw new TypeError('not a shape');
  return { ...thing, id: newId(), parent, shape, box, kept: undefined };
}

/** As diagrams.net makes a further text of a line. It has no size of its own: the text stands around its place. */
export function newLineText(line: ThingId): Shape {
  const style = 'edgeLabel;html=1;align=center;verticalAlign=middle;resizable=0;points=[];';
  const cell = el('mxCell', { style, vertex: '1' }, [
    el('mxGeometry', { relative: '1', as: 'geometry' }),
  ]);
  const thing = readCell({ cell, around: undefined });
  if (thing.kind !== 'shape') throw new TypeError('not a shape');
  return { ...thing, id: newId(), parent: line, kept: undefined };
}

/**
 * How a new line goes: around the shapes in between, save in a drawing from diagrams.net, where the next program that
 * opens it would draw it otherwise.
 */
export const routeFor = ({ format }: Diagram): Line['route'] =>
  format === 'drawio' ? 'orthogonal' : 'around';

let begunLine: Thing | undefined;
export function newLine(parent: ThingId, from: End, to: End, route: Line['route']): Line {
  begunLine ??= readCell(blank({ kind: 'line' }));
  const thing = begunLine;
  if (thing.kind !== 'line') throw new TypeError('not a line');
  return { ...thing, id: newId(), parent, from, to, route, kept: undefined };
}

/** An id for the cell that the layers lie in, which nothing has yet. */
export const newBase = (known: ReadonlySet<string>, id = sure(ThingId, 'base')): ThingId =>
  known.has(id) ? newBase(known, sure(ThingId, `${id}-`)) : id;
