/** The files of the flows on the disk: which page shows which, and writing what was changed there. */
import { mkdir } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DiagramError, readDiagram } from '@meguri-dev/core';

import type { Problem, Save } from './events';

const PAGE = fileURLToPath(new URL('page.ts', import.meta.url));

/** The files that have a page, by their key. Only those are ever written. */
const known = new Map<string, string>();
export const isKnown = (key: string): boolean => known.has(key);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const textIn = (value: unknown, name: string): string => {
  const text = isRecord(value) ? value[name] : undefined;
  return typeof text === 'string' ? text : '';
};
/** Where the page is in the sidebar: the `title` of the file, or else `<epic>/UX Flow`. */
function titleOf(content: unknown, file: string): string {
  const epic = textIn(content, 'epic') || basename(file, '.flow.json');
  return textIn(content, 'title') || `${epic}/UX Flow`;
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
  const dir = await cacheOf(file);
  const importPath = join(dir, `${basename(file, '.flow.json')}-${key}.js`);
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
  const before = Bun.file(importPath);
  if (!(await before.exists()) || (await before.text()) !== code) {
    await mkdir(dir, { recursive: true });
    await Bun.write(importPath, code);
  }
  return { title, importPath };
}

/** Says why it was not written, if so. */
export async function saved({ key, base, text }: Save): Promise<Problem | undefined> {
  const file = known.get(key);
  if (file === undefined) return 'failed';
  try {
    // Nothing else than a flow goes into the file
    const { format } = await readDiagram(text);
    if (format !== 'flow') return 'failed';
    const now: unknown = await Bun.file(file).json();
    if (JSON.stringify(now) !== base) return 'changed';
    await Bun.write(file, text);
    return undefined;
  } catch (error) {
    if (!(error instanceof DiagramError)) console.error(`[meguri] ${file} was not saved:`, error);
    return 'failed';
  }
}
