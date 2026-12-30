/** A page of the drawing that a slide shows: it follows the page, and a file only says which one it is. */
import { expect, test } from 'bun:test';

import { PageId, sure } from '../src/brands';
import { findingsIn } from '../src/checking/check';
import { isShowing } from '../src/draw/showing';
import { guessed } from '../src/draw/text';
import { createCommands } from '../src/editor/commands';
import { createEditor } from '../src/editor/editor';
import { withText } from '../src/editor/edits';
import { readDiagram, writeDiagram } from '../src/file/open';
import { checkFile } from '../src/index';
import { richOf, type Diagram, type Shape } from '../src/model';
import { thingId } from './ids';

const FILE = {
  type: 'meguri',
  version: 1,
  pages: [
    {
      id: 'plan',
      name: 'Plan',
      things: [{ id: 'shop', text: 'Shop', box: [0, 0, 120, 60] }],
    },
    {
      id: 'talk',
      name: 'Talk',
      slide: { width: 1280, height: 720 },
      things: [{ id: 'shown', shape: 'image', box: [100, 100, 600, 300], shows: 'plan' }],
    },
  ],
};
const read = (): Promise<Diagram> => readDiagram(JSON.stringify(FILE));
const shownIn = ({ pages }: Diagram): Shape | undefined =>
  pages.flatMap(({ things }) => things).find(isShowing);
const pictureIn = (diagram: Diagram): string => decodeURIComponent(shownIn(diagram)?.image ?? '');
function started(diagram: Diagram) {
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
}

test('a file that says which page it is brings the picture of it', async () => {
  const diagram = await read();
  expect(pictureIn(diagram)).toContain('Shop');
  expect(findingsIn(diagram).filter(({ level }) => level === 'error')).toEqual([]);
});
test('the picture follows the page, also one step back', async () => {
  const { editor } = started(await read());
  editor.edit((page) => withText(page, thingId('shop'), richOf('Market')));
  expect(pictureIn(editor.diagram())).toContain('Market');
  editor.undo();
  expect(pictureIn(editor.diagram())).toContain('Shop');
});
test('our file does not hold the picture, and other files do', async () => {
  const diagram = await read();
  expect(writeDiagram(diagram, 'json')).not.toContain('svg+xml');
  const other = writeDiagram(diagram, 'drawio');
  expect(other).toContain('svg+xml');
  const again = await readDiagram(other);
  expect(shownIn(again)?.shows).toBe(sure(PageId, 'plan'));
  expect(writeDiagram(again, 'drawio')).toBe(other);
});
test('what it showed is gone: the last picture stays', async () => {
  const { editor } = started(await read());
  editor.editAll((diagram) => ({ ...diagram, pages: diagram.pages.slice(1) }));
  const [thing] = editor.diagram().pages[0]?.things.filter(({ kind }) => kind === 'shape') ?? [];
  expect(thing?.kind === 'shape' && thing.shows).toBeUndefined();
  expect(thing?.kind === 'shape' && decodeURIComponent(thing.image ?? '')).toContain('Shop');
});
test('two pages that show each other come to an end', async () => {
  const [plan, talk] = FILE.pages;
  const back = { id: 'back', shape: 'image', box: [0, 100, 90, 50], shows: 'talk' };
  const things = [...(plan?.things ?? []), back];
  const file = { ...FILE, pages: [{ ...plan, things }, talk] };
  const diagram = await readDiagram(JSON.stringify(file));
  const picture = diagram.pages[1]?.things.find(isShowing)?.image ?? '';
  expect(decodeURIComponent(picture)).toContain('Shop');
});
test('a slide offers the pages that are no slides, and shows the one that is chosen', async () => {
  const { editor, commands } = started(await read());
  expect(commands.pagesToShow()).toEqual([]);
  commands.openPage('talk');
  expect(commands.pagesToShow().map(({ id }) => String(id))).toEqual(['plan']);
  commands.showOnSlide(sure(PageId, 'plan'));
  const all = editor.page().things.filter(isShowing);
  expect(all).toHaveLength(2);
  expect(all[1]?.image).toContain('data:image/svg+xml');
});
test('the check says that the page is not there', async () => {
  const [, talk] = FILE.pages;
  const { findings } = await checkFile(JSON.stringify({ ...FILE, pages: [talk] }), 'a.megu');
  expect(findings.map(({ ids }) => ids)).toContainEqual(['shown']);
});
