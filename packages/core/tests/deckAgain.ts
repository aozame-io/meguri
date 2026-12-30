/** Slides that are written as a PowerPoint file here and opened again. */
import { guessed } from '../src/draw/text';
import { readDiagram } from '../src/file/open';
import { plain, type Diagram, type Page, type Shape, type Thing } from '../src/model';
import { drawPptx } from '../src/pptx/drawPptx';
import { thingId } from './ids';
import { box, deck, painter } from './pptxDeck';

export async function again(diagram: Diagram): Promise<Diagram> {
  const { paint } = painter();
  return readDiagram(await drawPptx(diagram, { measure: guessed, painter: paint }));
}
export async function pageAgain(things: (layer: string) => readonly Thing[], more?: Partial<Page>) {
  const { pages } = await again(deck(things, more));
  if (pages[0] === undefined) throw new Error('no slide');
  return pages[0];
}
export const named = <K extends Thing['kind']>(page: Page, name: string, kind: K) => {
  const found = page.things.find(
    (thing): thing is Extract<Thing, { kind: K }> =>
      thing.kind === kind && (thing.name === name || plain(thing.text) === name),
  );
  if (found === undefined) throw new Error(`nothing is called ${name}`);
  return found;
};
/** A shape with a name that PowerPoint would not give. */
export const called = (name: string, layer: string, more: Partial<Shape> = {}): Shape =>
  box(thingId(name), layer, more);
