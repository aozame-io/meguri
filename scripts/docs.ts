/**
 * docs/ の検査（`mise run test:docs`）と、props の表の書き直し（`mise run docs:props`）。
 *
 * 1. props の表が、エディターのソースのコメントと同じか（`--write` なら書き直して終わる）
 * 2. 訳（docs/ja・docs/zh）の見出しの段とコードが、原文（docs/ 直下）と同じか。中の文章も訳すコードには `translated` を付ける
 * 3. `file=…` の付いたサンプルが、React のアプリとして型検査とビルドに通るか。`file=` の無い ts・tsx には `nocheck` を付ける
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildCatalog, type Prop, propsIn } from '../packages/catalog/build';
import { PROPS_JA, PROPS_ZH } from '../packages/catalog/texts/props';

const ROOT = join(import.meta.dir, '..');
const DOCS = join(ROOT, 'docs');
/** node_modules が見つかり、git と lint が見ない場所 */
const SAMPLES = join(ROOT, 'dist/samples');

type Words = Readonly<Record<string, string>>;
const LANGUAGES: Record<string, { head: readonly string[]; words?: Words }> = {
  '.': { head: ['Prop', 'Type', 'What it is'] },
  ja: { head: ['prop', '型', '説明'], words: PROPS_JA },
  zh: { head: ['prop', '类型', '说明'], words: PROPS_ZH },
};

const read = (path: string): Promise<string> => Bun.file(join(DOCS, path)).text();
const cell = (text: string): string =>
  text.replaceAll(/\s+/gu, ' ').replaceAll('|', String.raw`\|`);

function table(
  props: readonly [string, Prop][],
  { head, words }: { head: readonly string[]; words?: Words },
): string {
  const rows = props.map(([name, { description, required, type }]) => [
    `\`${name}\`${required ? String.raw` \*` : ''}`,
    `\`${cell(type.raw ?? type.name)}\``,
    cell(words?.[description] ?? description),
  ]);
  return [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`).join('\n');
}

const MARKED = /(?<=<!-- props -->\n)[\s\S]*?(?=<!-- \/props -->)/u;
/** 表の桁揃えは `mise run fmt` がするので、空白の数と罫線の長さは比べない */
const plain = (text: string): string =>
  text.replaceAll(/ +/gu, ' ').replaceAll(/-{3,}/gu, '---').trim();

/** 食い違っているページ */
async function propsTables(write: boolean): Promise<string[]> {
  const dir = await mkdtemp(join(tmpdir(), 'meguri-docs-'));
  try {
    await buildCatalog(dir);
    const props = await propsIn(dir);
    const old = await Promise.all(
      Object.entries(LANGUAGES).map(async ([language, words]) => {
        const path = join(language, 'editor.md');
        const text = await read(path);
        const next = `\n${table(props, words)}\n\n`;
        const now = MARKED.exec(text)?.[0];
        if (now !== undefined && plain(now) === plain(next)) return [];
        if (write && now !== undefined)
          await Bun.write(
            join(DOCS, path),
            text.replace(MARKED, () => next),
          );
        return [`docs/${path}: props の表が古い（mise run docs:props で書き直す）`];
      }),
    );
    return write ? [] : old.flat();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

type Block = { info: string; code: string };
const blocksOf = (text: string): Block[] =>
  Array.from(text.matchAll(/^( *)```(?<info>.*)\n(?<code>[\s\S]*?)^\1```$/gmu), ({ groups }) => ({
    info: groups?.['info'] ?? '',
    code: groups?.['code'] ?? '',
  }));

/** 訳しても変わらないもの */
const shape = (text: string): string =>
  JSON.stringify([
    blocksOf(text).map(({ info, code }) => (/\btranslated\b/u.test(info) ? info : { info, code })),
    text.replaceAll(/```[\s\S]*?```/gu, '').match(/^#+(?= )/gmu),
  ]);

async function translations(pages: readonly string[]): Promise<string[]> {
  const checked = pages.flatMap((page) =>
    ['ja', 'zh'].map(async (language) => {
      const path = join(language, page);
      if (!(await Bun.file(join(DOCS, path)).exists())) return [`docs/${path}: 訳が無い`];
      const [own, translated] = await Promise.all([read(page), read(path)]);
      return shape(own) === shape(translated)
        ? []
        : [`docs/${path}: 見出しの段かコードが docs/${page} と違う`];
    }),
  );
  const found = await Promise.all(checked);
  return found.flat();
}

async function samples(pages: readonly string[]): Promise<string[]> {
  const problems: string[] = [];
  const files: string[] = [];
  await rm(SAMPLES, { recursive: true, force: true });
  await Promise.all(
    pages.map(async (page) => {
      const blocks = blocksOf(await read(page));
      await Promise.all(
        blocks.map(async ({ info, code }) => {
          const file = /\bfile=(?<file>[\w./-]+)/u.exec(info)?.groups?.['file'];
          if (file !== undefined) {
            const path = join(SAMPLES, page.replace('.md', ''), file);
            files.push(path);
            await Bun.write(path, code);
          } else if (/^(?:tsx?|jsx?)\b/u.test(info) && !info.includes('nocheck'))
            problems.push(`docs/${page}: file=… も nocheck も無い ${info} のコードがある`);
        }),
      );
    }),
  );
  if (files.length === 0) return [...problems, 'docs/ にサンプルが無い'];
  const config = {
    extends: '../../tsconfig.json',
    compilerOptions: { customConditions: ['react'] },
    include: ['.', '../../types'],
  };
  await Bun.write(join(SAMPLES, 'tsconfig.json'), JSON.stringify(config));
  const types = await Bun.$`bun check --no-script -p ${SAMPLES}`.nothrow();
  if (types.exitCode !== 0) problems.push('サンプルが型検査に通らない');
  const built = await Bun.build({
    entrypoints: files,
    conditions: ['react'],
    target: 'browser',
    // Bun や Node.js だけで動く、機械語の部品
    external: ['@resvg/resvg-js'],
    throw: false,
  });
  problems.push(...built.logs.filter(({ level }) => level === 'error').map(String));
  if (problems.length === 0) console.log(`docs: サンプル ${String(files.length)} 個が通った`);
  return problems;
}

const pages = await Array.fromAsync(new Bun.Glob('*.md').scan({ cwd: DOCS }));
const isWriting = process.argv.includes('--write');
const problems = await propsTables(isWriting);
// はじめかたのコードは、examples/react と同じもの
// oxlint-disable-next-line no-restricted-syntax -- 中で await する。2 つだけなので順に読む
for (const { info, code } of isWriting ? [] : blocksOf(await read('start.md'))) {
  const file = /\bfile=(?<file>\S+)/u.exec(info)?.groups?.['file'];
  // oxlint-disable-next-line no-await-in-loop -- 2 つだけ
  if (file !== undefined && (await Bun.file(join(ROOT, 'examples/react', file)).text()) !== code)
    problems.push(`docs/start.md: ${file} が examples/react と違う`);
}
if (!isWriting) problems.push(...(await translations(pages)), ...(await samples(pages)));
problems.forEach((problem) => {
  console.error(problem);
});
process.exitCode = problems.length === 0 ? 0 : 1;
