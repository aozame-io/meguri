/** Drawings as a folder of pages: which page is where, and what is written over. */
import { afterAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { folder } from '../src/folder';

const home = await mkdtemp(join(tmpdir(), 'meguri-folder-'));
afterAll(() => rm(home, { recursive: true }));
const drawing = (text: string): string =>
  JSON.stringify({
    type: 'meguri',
    version: 1,
    pages: [{ id: 'one', name: 'One', things: [{ id: 'a', text, box: [0, 0, 100, 50] }] }],
  });
const write = (name: string, text = drawing(name)): Promise<number> =>
  Bun.write(join(home, name), text);
await Promise.all([
  write('docs/a <b>.megu'),
  write('docs/index.megu'),
  write('docs/deep/flow.mmd', 'flowchart LR\n  a --> b\n'),
  write('docs/deep/flow.megu'),
  write('docs/notes.txt', 'no drawing'),
  write('docs/node_modules/x.megu'),
]);
const filesIn = async (name: string): Promise<string[]> => {
  const all = await readdir(join(home, name), { recursive: true });
  return all.filter((file) => file.endsWith('.html')).toSorted();
};
const read = (name: string): Promise<string> => Bun.file(join(home, name)).text();

test('each drawing has a page, and a list leads to them', async () => {
  const out = join(home, 'site');
  expect(await folder([join(home, 'docs')], { out })).toContain('4 drawings');
  expect(await filesIn('site')).toEqual([
    'a <b>.html',
    'deep/flow.megu.html',
    'deep/flow.mmd.html',
    'index.html',
    'index.megu.html',
  ]);
  const list = await read('site/index.html');
  expect(list).toContain('href="a%20%3Cb%3E.html"');
  expect(list).toContain('a &lt;b&gt;.megu');
  expect(list).not.toContain('<b>');
  expect(await read('site/deep/flow.mmd.html')).toContain('<a href="../index.html" rel="up">');
});
test('made again it has no page of a drawing that is gone, and it leaves the files of others', async () => {
  const out = join(home, 'again');
  await folder([join(home, 'docs')], { out });
  await write('again/CNAME', 'example.com');
  await folder([join(home, 'docs/deep')], { out });
  expect(await filesIn('again')).toEqual(['flow.megu.html', 'flow.mmd.html', 'index.html']);
  expect(await read('again/CNAME')).toBe('example.com');
  await expect(folder([join(home, 'docs')], { out: join(home, 'docs') })).rejects.toThrow(
    'has other files in it',
  );
});
test('one drawing is the page itself', async () => {
  const out = join(home, 'one');
  await folder([join(home, 'docs/index.megu')], { out });
  expect(await filesIn('one')).toEqual(['index.html']);
  expect(await read('one/index.html')).toContain('data-thing="a"');
});
test('says so when there is no drawing', async () => {
  await mkdir(join(home, 'empty'));
  await expect(folder([join(home, 'empty')], { out: join(home, 'none') })).rejects.toThrow(
    'there is no drawing',
  );
});
