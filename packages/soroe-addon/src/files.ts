/** The files of the flows on the disk: which page shows which, and writing what was changed there. */
import { mkdir, readdir } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { DiagramError, readDiagram } from '@meguri-dev/core';

import { playsFile, type Problem, type Save } from './events';
import { textIn } from './json';

const PAGE = fileURLToPath(new URL('page.ts', import.meta.url));
const PREVIEW = fileURLToPath(new URL('preview.ts', import.meta.url));

/** The files that have a page, by their key. Only those are ever written, and those beside a story file. */
const known = new Map<string, string>();

/** What stands for a diagram of play functions that nobody has saved yet. */
const NOTHING = 'null';
/** The content as `JSON.stringify` writes it. A file that is no JSON is given as it is, so that it is not taken for another. */
async function contentOf(file: string): Promise<string> {
  const now = Bun.file(file);
  if (!(await now.exists())) return NOTHING;
  const text = await now.text();
  try {
    return JSON.stringify(JSON.parse(text));
  } catch {
    return text;
  }
}
/** The file that the key stands for. A diagram of play functions has one as soon as its stories are there. */
async function fileOf(key: string, root: string): Promise<string | undefined> {
  const plays = playsFile(key);
  if (plays === undefined) return known.get(key);
  const isThere = await Bun.file(resolve(root, plays.stories)).exists();
  return isThere ? resolve(root, plays.file) : undefined;
}
/** What the page has to know of its file; `undefined` when it has none. */
export async function heldBy(
  key: string,
  root = rootOf(),
): Promise<{ content?: string } | undefined> {
  const file = await fileOf(key, root);
  if (file === undefined) return undefined;
  return playsFile(key) === undefined ? {} : { content: await contentOf(file) };
}
/** Where the page is in the sidebar: the `title` of the file, or else `<epic>/UX Flow`, with the `variant` behind it. */
function titleOf(content: unknown, file: string): string {
  const epic = textIn(content, 'epic') || basename(file, '.flow.json');
  const variant = textIn(content, 'variant');
  return (
    textIn(content, 'title') || [epic, 'UX Flow', variant].filter((part) => part !== '').join('/')
  );
}

/** `node_modules/.cache/meguri` of the project that the file is in. */
async function cacheOf(file: string): Promise<string> {
  // oxlint-disable-next-line no-restricted-syntax -- goes up from folder to folder, and the nearest one wins
  for (let dir = dirname(file); dirname(dir) !== dir; dir = dirname(dir)) {
    // oxlint-disable-next-line no-await-in-loop -- the nearest one wins
    if (await Bun.file(join(dir, 'package.json')).exists())
      return join(dir, 'node_modules/.cache/meguri');
  }
  return join(dirname(file), 'node_modules/.cache/meguri');
}

/**
 * Writes the story file that stands for a flow: its docs page is the map, which works with every renderer. It imports the
 * flow, so the page follows the file.
 */
export async function pageFor(file: string): Promise<{ title: string; importPath: string }> {
  const content: unknown = await Bun.file(file).json();
  // Says where the file is wrong as the catalog is built, not on the page
  await readDiagram(JSON.stringify(content));
  const title = titleOf(content, file);
  const key = Bun.hash(file).toString(36);
  known.set(key, file);
  const importPath = join(await cacheOf(file), `${basename(file, '.flow.json')}-${key}.js`);
  const code = `// Written by @meguri-dev/soroe-addon: not to be edited
import { flowChanged, flowPage } from ${JSON.stringify(PAGE)};

import file from ${JSON.stringify(file)};

export default {
  title: ${JSON.stringify(title)},
  parameters: { docs: { page: () => flowPage(file, ${JSON.stringify(key)}), toc: false } },
};
export const Flow = {};

if (import.meta.hot)
  import.meta.hot.accept(${JSON.stringify(file)}, (now) => flowChanged(now?.default, ${JSON.stringify(key)}));
`;
  await writeCode(importPath, code);
  return { title, importPath };
}

/** Only what is new: the catalog is built again when a file of it is written. */
async function writeCode(file: string, code: string): Promise<void> {
  const before = Bun.file(file);
  if ((await before.exists()) && (await before.text()) === code) return;
  await mkdir(dirname(file), { recursive: true });
  await Bun.write(file, code);
}

/** The root of the project. Soroe up to 0.1.0-alpha.9 does not tell its addons, and `soroe build --cwd <dir>` runs elsewhere. */
export function rootOf(args = process.argv.slice(2)): string {
  const { values } = parseArgs({ args, options: { cwd: { type: 'string' } }, strict: false });
  return resolve(typeof values.cwd === 'string' ? values.cwd : '.');
}

/** The saved diagrams. Without a glob, all in the folders of the project, but not in what is installed there. */
async function playsFiles(root: string, glob?: string): Promise<string[]> {
  const scan = (pattern: string, cwd = root): Promise<string[]> =>
    Array.fromAsync(new Bun.Glob(pattern).scan({ cwd }));
  if (glob !== undefined) return scan(glob);
  const inside = await readdir(root, { withFileTypes: true });
  const folders = inside.filter(
    (one) => one.isDirectory() && !/^(?:\.|node_modules$)/u.test(one.name),
  );
  const found = await Promise.all([
    scan('*.plays.json'),
    ...folders.map(async ({ name }) => {
      const files = await scan('**/*.plays.json', join(root, name));
      return files.map((file) => join(name, file));
    }),
  ]);
  return found.flat().filter((file) => !/(?:^|[\\/])node_modules[\\/]/u.test(file));
}

/**
 * Writes the module that draws what play functions do, on the docs page of their component. The saved diagrams are in it,
 * since a built catalog has no server to ask.
 */
export async function previewFor(playsGlob?: string, root = rootOf()): Promise<string> {
  const files = await playsFiles(root, playsGlob);
  const contents = await Promise.all(
    files
      .toSorted()
      .map(async (file): Promise<[string, string]> => [
        `./${relative(root, resolve(root, file)).replaceAll('\\', '/')}`,
        await contentOf(resolve(root, file)),
      ]),
  );
  const code = `// Written by @meguri-dev/soroe-addon: not to be edited
import { drawPlays } from ${JSON.stringify(PREVIEW)};

drawPlays(${JSON.stringify(Object.fromEntries(contents), null, 2)});
`;
  const target = join(
    await cacheOf(join(root, 'package.json')),
    `plays-${Bun.hash(root).toString(36)}.js`,
  );
  await writeCode(target, code);
  return target;
}

/** Says why it was not written, if so. */
export async function saved(
  { key, base, text }: Save,
  root = rootOf(),
): Promise<Refused | undefined> {
  const file = await fileOf(key, root);
  if (file === undefined) return { problem: 'failed' };
  try {
    // Nothing else than a flow goes into the file
    const { format } = await readDiagram(text);
    if (format !== 'flow') return { problem: 'failed' };
    const theirs = await contentOf(file);
    if (theirs !== base) return { problem: 'changed', theirs };
    await Bun.write(file, text);
    return undefined;
  } catch (error) {
    if (!(error instanceof DiagramError)) console.error(`[meguri] ${file} was not saved:`, error);
    return { problem: 'failed' };
  }
}
type Refused = { readonly problem: Problem; readonly theirs?: string };
