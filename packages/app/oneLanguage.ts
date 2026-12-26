/**
 * アプリが、使う人の言語の言葉だけを読むようにする。
 *
 * エディターの言葉は、どの言語も 1 つの式に並べて書いてある。ライブラリとしてはそのまま配り、アプリを作るときだけ、
 * `languages.ts` の代わりに、言語ごとの別のファイルから読むものを入れる。どのファイルもサービスワーカーが取っておくので、
 * ネットワークが無くても、どの言語でも開く。
 */
import { join } from 'node:path';

import type { BunPlugin } from 'bun';

import { LANGUAGES } from '../meguri/src/languages';

/** 言葉は、文字と、引数だけから文を作る関数でできている。外の名前を使う関数があれば、build.test.ts が落ちる。 */
export function codeOf(value: unknown): string {
  if (typeof value === 'function') return `(${String(value)})`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const parts = Object.entries(value).map(([key, one]) => `${JSON.stringify(key)}:${codeOf(one)}`);
  return `{${parts.join(',')}}`;
}

const NAMES = Object.keys(LANGUAGES);
const LOADER = `
import { languageOf } from ${JSON.stringify(join(import.meta.dir, 'src/words.ts'))};
const files = { ${NAMES.map((name) => `${name}: () => import('words:${name}')`).join(',')} };
const [language] = languageOf(navigator.languages).split('-');
export const LANGUAGES = { [language]: (await files[language]()).words };
`;

export const oneLanguage: BunPlugin = {
  name: 'one-language',
  setup(build) {
    build.onLoad({ filter: /\/meguri\/src\/languages\.ts$/u }, () => ({
      contents: LOADER,
      loader: 'js',
    }));
    build.onResolve({ filter: /^words:/u }, ({ path }) => ({
      path: path.replace('words:', ''),
      namespace: 'words',
    }));
    build.onLoad({ filter: /.*/u, namespace: 'words' }, ({ path }) => ({
      contents: `export const words = ${codeOf(Object.entries(LANGUAGES).find(([name]) => name === path)?.[1])};`,
      loader: 'js',
    }));
  },
};
