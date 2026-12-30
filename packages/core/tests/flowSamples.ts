/** A file of screens and the moves between them, as another program writes it. */
import { expect } from 'bun:test';

import { readDiagram, writeDiagram } from '../src/file/open';
import { entry, list, partsOf, type Entry } from '../src/file/values';
import type { Diagram, Shape, Thing } from '../src/model';

export const FILE = {
  $schema: 'https://example.com/flow.schema.json',
  epic: 'Order',
  title: 'Pages/Order flow',
  scenarios: [{ id: 'buy', label: 'Buy coffee' }],
  nodes: [
    {
      id: 'shop',
      type: 'screen',
      data: {
        label: 'Shop',
        stories: [{ id: 'shop--default' }, { id: 'shop--full', label: 'Full' }],
        scenarios: ['buy', 'typo'],
        status: 'done',
      },
    },
    { id: 'valid', data: { label: 'Valid?', kind: 'decision' } },
    { id: 'cancel', data: { label: 'Cancel', noStoryReason: 'Planned for May' } },
  ],
  edges: [
    { id: 'pay', source: 'shop', target: 'valid', label: 'Pay', data: { scenarios: ['buy'] } },
    { id: 'cancel', source: 'valid', target: 'cancel', animated: true },
  ],
};
export type Written = Entry & { nodes: Entry[]; edges: Entry[] };
export const open = (file: object = FILE): Promise<Diagram> => readDiagram(JSON.stringify(file));
export const written = (diagram: Diagram): Written => {
  const file = entry(JSON.parse(writeDiagram(diagram)), '');
  const { need } = partsOf(file, '');
  return { ...file, nodes: need('nodes', list(entry)), edges: need('edges', list(entry)) };
};
export const thingsOf = (diagram: Diagram): readonly Thing[] => diagram.pages[0]?.things ?? [];
export const shapeOf = (diagram: Diagram, id: string): Shape => {
  const found = thingsOf(diagram).find((thing) => thing.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
};
export const edited = (
  diagram: Diagram,
  edit: (things: readonly Thing[]) => readonly Thing[],
): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page, i) => (i === 0 ? { ...page, things: edit(page.things) } : page)),
});
export const changed = (diagram: Diagram, id: string, by: Partial<Shape>): Diagram =>
  edited(diagram, (things) =>
    things.map((thing) => {
      if (thing.id !== id || thing.kind !== 'shape') return thing;
      return { ...thing, ...by };
    }),
  );
export const layerOf = (diagram: Diagram): string => thingsOf(diagram)[0]?.id ?? '';
/** Written and read again, it is the same drawing. */
export async function expectKept(diagram: Diagram): Promise<Written> {
  const again = await readDiagram(writeDiagram(diagram));
  expect(again.pages).toEqual([...diagram.pages]);
  return written(diagram);
}

/** As `expectKept`, for things in an order that only a file with other shapes keeps: screens first, then moves. */
export async function expectKeptUnordered(diagram: Diagram): Promise<Written> {
  const again = await readDiagram(writeDiagram(diagram));
  const byId = (of: Diagram): Thing[] => thingsOf(of).toSorted((a, b) => a.id.localeCompare(b.id));
  expect(byId(again)).toEqual(byId(diagram));
  return written(diagram);
}
