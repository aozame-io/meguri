/** A component with a line of text and a button, and the page with a copy of it. */
import { Color, sure } from '../src/brands';
import { guessed } from '../src/draw/text';
import { createCommands, type Commands } from '../src/editor/commands';
import { createEditor, type Editor } from '../src/editor/editor';
import { withLook } from '../src/editor/edits';
import { plain, richOf, type Diagram, type Page, type Shape, type Thing } from '../src/model';
import { thingId, thingIds } from './ids';
import { drawing, get, made } from './stackSamples';

export const open = (diagram: Diagram): { editor: Editor; commands: Commands } => {
  const editor = createEditor(diagram, {
    measure: guessed,
    onChange: () => undefined,
    onDraw: () => undefined,
  });
  const commands = createCommands(editor, {
    screen: () => ({ width: 800, height: 600 }),
    newText: () => 'Text',
    visit: () => undefined,
  });
  return { editor, commands };
};
export const CARD = made(thingId('card'), [200, 100], {
  parent: thingId('layer'),
  container: true,
  text: richOf('Card'),
});
export const inCard = (id: string, x: number, change: Partial<Shape> = {}): Shape =>
  made(thingId(id), [50, 20], {
    parent: thingId('card'),
    box: { x, y: 10, width: 50, height: 20 },
    ...change,
  });
/** A card that is a component, with one copy of it. */
export function twoCards(things: readonly Shape[] = [CARD, inCard('a', 10), inCard('b', 80)]) {
  const { editor, commands } = open(drawing(things));
  editor.select(thingIds(things[0]?.id ?? ''));
  commands.makeComponent();
  commands.duplicate();
  const [copy = ''] = editor.selection();
  return { editor, commands, copy };
}
export const partOf = (page: Page, copy: string, original: string): Thing | undefined => {
  const inside = (thing: Thing): boolean =>
    thing.parent === copy || page.things.some((one) => one.id === thing.parent && inside(one));
  return page.things.find((thing) => thing.copyOf === original && inside(thing));
};
export const shapeOf = (page: Page, copy: string, original: string): Shape =>
  get(page, partOf(page, copy, original)?.id ?? '');
export const said = (thing: Thing | undefined): string => plain(thing?.text ?? []);
export const fill = (page: Page, id: string, color: string): Page =>
  withLook(page, [id], { fill: sure(Color, color) });
