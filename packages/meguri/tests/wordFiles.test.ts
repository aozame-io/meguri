/** The words of one language alone: what is written into its file, and which one a browser gets. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { LANGUAGES } from '../src/languages';
import { codeOf } from '../wordFiles';

let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'meguri-words-'));
});
afterAll(() => rm(folder, { recursive: true, force: true }));

/** What the words say, whatever a function among them is asked about. */
const said = (value: unknown): unknown => {
  if (typeof value === 'function')
    return [1, 2].map((one): unknown => Reflect.apply(value, undefined, [one, one, one]));
  if (typeof value !== 'object' || value === null) return value;
  return Object.entries(value).map(([key, one]) => [key, said(one)]);
};
test.each(Object.entries(LANGUAGES))(
  'the words written into the file of %s say the same',
  async (name, words) => {
    const file = join(folder, `${name}.js`);
    await Bun.write(file, `export const words = ${codeOf(words)};`);
    const read = (await import(file)) as { words: unknown };
    expect(said(read.words)).toEqual(said(words));
  },
);

test.each([
  [['fr', 'ja-JP', 'en'], 'ja'],
  [['zh-CN'], 'zh'],
  [['fr'], 'en'],
  [[], 'en'],
] as const)('a browser with %j gets %s alone', async (languages, name) => {
  const path = join(import.meta.dir, '../src/readersLanguage.ts');
  const script = `
    Object.defineProperty(globalThis, 'navigator', { value: { languages: ${JSON.stringify(languages)} } });
    const { wordsIn } = await import(${JSON.stringify(path)});
    console.log(wordsIn('en').leads);`;
  const run = Bun.spawn([process.execPath, '-e', script], { stdout: 'pipe' });
  const text = await new Response(run.stdout).text();
  expect(text.trim()).toBe(LANGUAGES[name].leads);
});
