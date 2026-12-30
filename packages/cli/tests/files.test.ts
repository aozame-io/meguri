/** What the tool is given is looked at before it is read. */
import { afterAll, expect, test } from 'bun:test';
import { mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { MOST } from '@meguri-dev/core';

import { checked, opened } from '../src/files';

const folder = await mkdtemp(join(tmpdir(), 'meguri-cli-'));
afterAll(() => rm(folder, { recursive: true }));
const put = async (name: string, text: string | Uint8Array): Promise<string> => {
  const file = join(folder, name);
  await writeFile(file, text);
  return file;
};

const HEAD = { type: 'meguri', version: 1 };

test('says that a file is too large without reading it', async () => {
  const file = await put('large.megu', '{}');
  await truncate(file, MOST.file + 1);
  await expect(checked(file)).rejects.toThrow('is too large: a drawing has up to 500 MB');
});
test('says that there is no such file', async () => {
  await expect(checked(join(folder, 'none.megu'))).rejects.toThrow('cannot be read');
});
test('says where a broken file with logos is wrong', async () => {
  const file = await put('broken.megu', '{ "icon": "aws:lambda", ');
  const { diagram, findings } = await checked(file);
  expect(diagram).toBeUndefined();
  expect(findings).toHaveLength(1);
});
test('puts a logo in, and tells the one that it does not know', async () => {
  const thing = (id: string, icon: string) => ({ id, kind: 'shape', icon, box: [0, 0] });
  const pages = [{ id: 'p', name: 'P', things: [thing('a', 'aws:lambda'), thing('b', 'aws:zzz')] }];
  const file = await put('logos.megu', JSON.stringify({ ...HEAD, pages }));
  const { findings } = await checked(file);
  expect(findings.map(({ text }) => text).join(' ')).toContain('there is no icon “aws:zzz”');
  expect(findings.map(({ text }) => text).join(' ')).not.toContain('aws:lambda');
  const good = await put(
    'good.megu',
    JSON.stringify({ ...HEAD, pages: [{ ...pages[0], things: [thing('a', 'aws:lambda')] }] }),
  );
  const { pages: read } = await opened(good);
  expect(read[0]?.things.some(({ id }) => id === 'a')).toBe(true);
});
test('a logo is as large and as colored as it comes, but for what is said beside it', async () => {
  const things = [
    { id: 'usual', kind: 'shape', icon: 'aws:lambda' },
    {
      id: 'own',
      kind: 'shape',
      icon: 'aws:lambda',
      box: [200, 30, 90, 80],
      text: 'Send',
      look: { opacity: 0.5 },
      textLook: { bold: true },
    },
  ];
  const file = await put(
    'looks.megu',
    JSON.stringify({ ...HEAD, pages: [{ id: 'p', name: 'P', things }] }),
  );
  const { pages } = await opened(file);
  const [usual, own] = ['usual', 'own'].map((id) => {
    const found = pages[0]?.things.find((one) => one.id === id);
    if (found?.kind !== 'shape') throw new Error(`no ${id}`);
    return found;
  });
  expect(usual?.box.width).toBeGreaterThan(20);
  expect(usual?.box.height).toBe(usual?.box.width ?? 0);
  expect(usual?.image).toStartWith('data:image/');
  expect(own).toMatchObject({
    image: usual?.image,
    box: { x: 200, y: 30, width: 90, height: 80 },
    text: [{ text: 'Send' }],
    look: { ...usual?.look, opacity: 0.5 },
    textLook: { ...usual?.textLook, bold: true },
  });
});
test('reads what programs of Windows saved: with a sign at the start, and in UTF-16', async () => {
  const thing = { id: 'a', kind: 'shape', icon: 'aws:lambda', box: [0, 0] };
  const pages = [{ id: 'p', name: 'P', things: [thing] }];
  const marked = await put('marked.megu', `\uFEFF${JSON.stringify({ ...HEAD, pages })}`);
  const { findings } = await checked(marked);
  expect(findings.filter(({ level }) => level === 'error')).toEqual([]);
  const sql = Buffer.from('\uFEFFCREATE TABLE stock (id int);', 'utf16le');
  const { pages: read } = await opened(await put('stock.sql', sql));
  expect(JSON.stringify(read)).toContain('"stock"');
});
