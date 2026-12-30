/** Folders of pages, and the order of all of them. */
import { describe, expect, test } from 'bun:test';

import { readDiagram } from '../src/file/open';
import { writeOwn } from '../src/file/ownWrite';
import { writeDrawio } from '../src/file/write';
import { newDiagram, newPage, type Diagram } from '../src/model';
import { open } from './toldEditor';

/** `a b/x b/y`: the page `a`, and `x` and `y` in the folder `b`. */
const pagesOf = (all: string): Diagram => ({
  ...newDiagram(),
  pages: all.split(' ').map((one) => {
    const [name = '', folder] = one.split('/').toReversed();
    return Object.assign(newPage(name), { id: name, folder });
  }),
});
const namesOf = ({ pages }: Diagram): string =>
  pages.map(({ name, folder }) => (folder === undefined ? name : `${folder}/${name}`)).join(' ');

function on(all: string, page?: string) {
  const { editor, commands } = open(pagesOf(all));
  if (page !== undefined) editor.showPage(page);
  return { editor, commands, now: () => namesOf(editor.diagram()) };
}

describe('folders', () => {
  test('a new one begins where the page is, and more pages go to its end', () => {
    const { editor, commands, now } = on('a b c d', 'b');
    commands.putInFolder('F');
    expect(now()).toBe('a F/b c d');
    editor.showPage('d');
    commands.putInFolder('F');
    expect(now()).toBe('a F/b F/d c');
    expect(commands.pageFolders()).toEqual(['F']);
  });
  test('a page that leaves stands behind the folder, and so does one that begins another', () => {
    const { commands, now } = on('a F/b F/c d', 'b');
    commands.putInFolder(undefined);
    expect(now()).toBe('a F/c b d');
    const other = on('a F/b F/c d', 'b');
    other.commands.putInFolder('G');
    expect(other.now()).toBe('a F/c G/b d');
  });
  test('the last page of a folder leaves it where it was', () => {
    const { commands, now } = on('a F/b c', 'b');
    commands.putInFolder(undefined);
    expect(now()).toBe('a b c');
    expect(commands.pageFolders()).toEqual([]);
  });
  test('another name is one step, and that of another folder makes one of both', () => {
    const { editor, commands, now } = on('F/a F/b c G/d');
    commands.renameFolder('F', 'H');
    expect(now()).toBe('H/a H/b c G/d');
    commands.renameFolder('H', 'G');
    expect(now()).toBe('c G/d G/a G/b');
    commands.renameFolder('G', undefined);
    expect(now()).toBe('c d a b');
    editor.undo();
    expect(now()).toBe('c G/d G/a G/b');
  });
});

describe('the order', () => {
  test('a page moves on inside its folder and no further, and past a whole one outside', () => {
    const inside = on('a F/b F/c d', 'b');
    expect([inside.commands.canMovePage(-1), inside.commands.canMovePage(1)]).toEqual([
      false,
      true,
    ]);
    inside.commands.movePage(-1);
    expect(inside.now()).toBe('a F/b F/c d');
    inside.commands.movePage(1);
    expect(inside.now()).toBe('a F/c F/b d');
    const outside = on('a F/b F/c d', 'a');
    outside.commands.movePage(1);
    expect(outside.now()).toBe('F/b F/c a d');
    outside.commands.movePage(-1);
    expect(outside.now()).toBe('a F/b F/c d');
  });
  test('sorted, numbers count as numbers and folders stay whole', () => {
    const { editor, commands, now } = on('P10 M/z P2 M/a b');
    commands.sortPages();
    expect(now()).toBe('b M/a M/z P2 P10');
    const before = editor.diagram();
    commands.sortPages();
    expect(editor.diagram()).toBe(before);
  });
  test('a page that is put beside another is in the folder of that', () => {
    const { commands, now } = on('a F/b F/c d');
    commands.placePages({ page: 'a' }, { beside: { page: 'b' }, where: 'after' });
    expect(now()).toBe('F/b F/a F/c d');
    commands.placePages({ page: 'c' }, { beside: { page: 'd' }, where: 'after' });
    expect(now()).toBe('F/b F/a d c');
    commands.placePages({ page: 'c' }, { beside: { folder: 'F' }, where: 'after' });
    expect(now()).toBe('F/c F/b F/a d');
    commands.placePages({ page: 'd' }, { beside: { folder: 'F' }, where: 'before' });
    expect(now()).toBe('d F/c F/b F/a');
  });
  test('a folder goes as a whole, and never into another one', () => {
    const { commands, now } = on('F/a F/b c G/d G/e');
    commands.placePages({ folder: 'F' }, { beside: { page: 'd' }, where: 'after' });
    expect(now()).toBe('c G/d G/e F/a F/b');
    commands.placePages({ folder: 'F' }, { beside: { page: 'c' }, where: 'before' });
    expect(now()).toBe('F/a F/b c G/d G/e');
    commands.placePages({ folder: 'F' }, { beside: { page: 'a' }, where: 'after' });
    expect(now()).toBe('F/a F/b c G/d G/e');
  });
});

test('both forms of files keep the folders', async () => {
  const diagram = pagesOf('a F/b F/c');
  expect(namesOf(await readDiagram(writeOwn(diagram)))).toBe('a F/b F/c');
  const again = await readDiagram(writeDrawio(diagram));
  expect(namesOf(again)).toBe('a F/b F/c');
  // Out of its folder, nothing is left of that in the file
  const out = {
    ...again,
    pages: again.pages.map((page) => Object.assign(page, { folder: undefined })),
  };
  expect(writeDrawio(out)).not.toContain('meguriFolder');
});
