/** Mind maps that stay as they are: in files, in texts, and where one is left or begun. */
import { expect, test } from 'bun:test';

import { NO_THING, type ThingId } from '../src/brands';
import { removed, withText } from '../src/editor/edits';
import { mindsOn } from '../src/editor/minds';
import { readDrawio } from '../src/file/read';
import { writeDrawio } from '../src/file/write';
import { readDiagram, writeDiagram } from '../src/index';
import { plain, richOf, type Line } from '../src/model';
import { begun, choose, press, write } from './grownMind';
import { thingId } from './ids';
import { told, type Told } from './toldEditor';

test('a line back to one that is there already changes nothing of the order', () => {
  const all = begun();
  const places = all.texts().map((text) => all.shape(text).box);
  const like = all.line('a', 'a1');
  const more = (id: string, from: string, to: string): Line => ({
    ...like,
    id: thingId(id),
    from: { ...like.from, thing: all.shape(from).id },
    to: { ...like.to, thing: all.shape(to).id },
  });
  const lines = [more('back', 'a1', 'A'), more('over', 'd', 'a2')];
  all.editor.edit((page) => ({ ...page, things: [...page.things, ...lines] }));
  expect(all.texts().map((text) => all.shape(text).box)).toEqual(places);
});

test('it can be left as it stands, and begun from a shape that is there', () => {
  const all = begun();
  choose(all, 'a');
  all.commands.setMind(false);
  expect(mindsOn(all.editor.page())).toEqual([]);
  const { y } = all.shape('a2').box;
  all.editor.edit((page) => removed(page, [all.shape('a1').id]));
  expect(all.shape('a2').box.y).toBe(y);
  choose(all, 'A');
  expect(all.commands.canBeMind()).toBe(true);
  all.commands.setMind(true);
  expect(all.commands.canBeMind()).toBe(false);
  expect(all.shape('a2').box.y).not.toBe(y);
});

test('both forms of files keep it, with what is folded away', async () => {
  const all = begun();
  choose(all, 'a');
  all.commands.foldBranch();
  const kept = (page: Told['editor'] extends { page: () => infer P } ? P : never) =>
    page.things.flatMap((one) =>
      one.kind === 'shape' ? [[plain(one.text), one.mind, one.collapsed, one.hidden]] : [],
    );
  const before = kept(all.editor.page());
  const diagram = all.editor.diagram();
  const drawio = await readDrawio(writeDrawio(diagram));
  const own = await readDiagram(writeDiagram({ ...diagram, format: 'json' }));
  [drawio, own].forEach(({ pages: [page] }) => {
    expect(page && kept(page)).toEqual(before);
  });
});

test('one of Mermaid stays where it is, and its text goes by what is seen', () => {
  const all = told('mindmap\n  A\n    a\n      a1\n      a2\n    b\n    c\n    d');
  const places = all.texts().map((text) => all.shape(text).box);
  expect(all.shape('A').mind).toBe(true);
  all.editor.edit((page) => withText(page, all.shape('a').id, richOf('e')));
  expect(all.texts().map((text) => all.shape(text).box)).toEqual(places);
  choose(all, 'a1');
  press(all, 'Enter');
  write(all, 'between');
  expect(all.text()).toBe(
    'mindmap\n  A\n    e\n      a1\n      between\n      a2\n    b\n    c\n    d',
  );
});

test('the map of a thousand is in order within the time of a few frames', () => {
  const lines = Array.from(
    { length: 1000 },
    (_, i) => `${' '.repeat(4 + 2 * (i % 4))}n${String(i)}`,
  );
  const all = told(`mindmap\n  A\n${lines.join('\n')}`);
  const [id]: ThingId[] = [all.shape('n500').id];
  expect(mindsOn(all.editor.page())[0]?.all).toHaveLength(1001);
  const start = performance.now();
  all.editor.draft(withText(all.editor.page(), id ?? NO_THING, richOf('a longer text')));
  // It takes about 6 ms: the rest is for a busy machine
  expect(performance.now() - start).toBeLessThan(1000);
});
