/**
 * Puts the words of each language into a file of its own. The sources have the languages side by side, so that a bundler
 * alone would take all of them for one. The package is made with this. An app in this repository, which bundles the sources, needs it too.
 */
import { join } from 'node:path';

import type { BunPlugin } from 'bun';

import { LANGUAGES } from './src/languages';

/** Words are texts, and functions that make one of nothing but what they are given: wordFiles.test.ts sees to that. */
export function codeOf(value: unknown): string {
  if (typeof value === 'function') return `(${String(value)})`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const parts = Object.entries(value).map(([key, one]) => `${JSON.stringify(key)}:${codeOf(one)}`);
  return `{${parts.join(',')}}`;
}

const SRC = join(import.meta.dir, 'src');
/** Where the words of a language are → what is read in place of that file. */
const CODES = new Map(
  Object.entries(LANGUAGES).map(([name, words]) => [
    join(SRC, `words${name.charAt(0).toUpperCase()}${name.slice(1)}.ts`),
    `export const ${name} = ${codeOf(words)};`,
  ]),
);

export const wordFiles: BunPlugin = {
  name: 'word-files',
  setup(build) {
    build.onLoad({ filter: /\/words(?:En|Ja|Zh)\.ts$/u }, ({ path }) => {
      const contents = CODES.get(path);
      return contents === undefined ? undefined : { contents, loader: 'js' };
    });
  },
};
