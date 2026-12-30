/**
 * 公開するサイト（ガイドと、試せるエディター・アプリ・見本）を site/.vitepress/dist に作る（`mise run site:build`）。
 * main に入ると .github/workflows/site.yml がこれを GitHub Pages に出す。行き先の無いリンクがあれば落とす。
 */
import { join } from 'node:path';

import { buildApp } from '../packages/app/build';
import { buildPublished } from '../packages/catalog/build';
import { buildCli } from '../packages/cli/build';
import { buildDemo } from '../packages/demo/build';
import { deadLinks } from '../site/links';
import { APP_DIR, BASE, CLI_DIR, DEMO_DIR, LICENSES, PLACES } from '../site/meta';

const ROOT = join(import.meta.dir, '..');
const DIST = join(ROOT, 'site/.vitepress/dist');

/** examples/ のアプリ。npm の meguri の代わりに、packages/ のものを束ねる */
async function buildExample(name: string, outdir: string): Promise<void> {
  const from = join(ROOT, 'examples', name);
  const page = await Bun.file(join(from, 'index.html')).text();
  const built = await Bun.build({
    entrypoints: [join(from, 'src/main.tsx')],
    outdir,
    target: 'browser',
    conditions: ['react'],
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: true,
    splitting: true,
    publicPath: './',
    naming: {
      entry: 'main-[hash].[ext]',
      asset: '[name]-[hash].[ext]',
      chunk: 'part-[hash].[ext]',
    },
  });
  if (!built.success) throw new Error(`examples/${name} was not built`);
  const files = await Array.fromAsync(new Bun.Glob('main-*').scan({ cwd: outdir }));
  const styles = files
    .filter((file) => file.endsWith('.css'))
    .map((file) => `<link rel="stylesheet" href="./${file}" />`);
  const script = files.find((file) => file.endsWith('.js'));
  if (script === undefined || !page.includes('/src/main.tsx'))
    throw new Error(`examples/${name} has no script`);
  await Bun.write(
    join(outdir, 'index.html'),
    page
      .replace('/src/main.tsx', `./${script}`)
      .replace('</head>', `${styles.join('\n')}\n</head>`),
  );
}

/** 束ねて配る、他の人のコードのライセンス。アプリの分は app/licenses.txt にあるので、その続きに足す */
async function writeLicenses(): Promise<void> {
  const names = ['react', 'react-dom', 'scheduler', 'vue', 'vitepress', 'minisearch', 'mark.js'];
  const more = ['focus-trap', 'tabbable', '@vueuse/core', '@najimu/theme'];
  const texts = await Promise.all(
    [...names, ...more].map(async (name) => {
      const cwd = join(ROOT, 'node_modules', name);
      const files = await Array.fromAsync(new Bun.Glob('**/{LICENSE*,OFL.txt}').scan({ cwd }));
      if (files.length === 0) throw new Error(`${name} has no license`);
      const found = await Promise.all(files.map((file) => Bun.file(join(cwd, file)).text()));
      return [name, ...found].join('\n\n');
    }),
  );
  const app = await Bun.file(join(DIST, APP_DIR, 'licenses.txt')).text();
  await Bun.write(join(DIST, LICENSES), [app, ...texts].join('\n\n'));
}

const vitepress = await Bun.$`bunx --bun vitepress build site`.cwd(ROOT).nothrow();
if (vitepress.exitCode !== 0) process.exit(vitepress.exitCode);

// VitePress が dist を作り直すので、残りは後から入れる
const demo = (name: string): string => join(DIST, DEMO_DIR, name);
await Promise.all([
  buildApp(join(DIST, APP_DIR)),
  buildCli(join(DIST, CLI_DIR)),
  buildDemo(demo('editor')),
  buildExample('react', demo('react')),
  buildExample('workflow', demo('workflow')),
  buildPublished(demo('catalog')),
]);
await writeLicenses();

const built = (names: string): Promise<string[]> =>
  Array.fromAsync(new Bun.Glob(names).scan({ cwd: DIST }));
// `{*,ja/*}` のように `/` を `{ }` の中に書くと、Bun の Glob は何も見つけない
const [files, translated, texts, tools] = await Promise.all([
  built('*.html'),
  built('{ja,zh}/*.html'),
  built('*.txt'),
  built(`${CLI_DIR}/*`),
]);
if (files.length === 0 || translated.length === 0)
  throw new Error('ガイドのページが見つからず、リンクを確かめられない');
const pages = new Map(
  await Promise.all(
    [...files, ...translated].map(
      async (file) => [file, await Bun.file(join(DIST, file)).text()] as const,
    ),
  ),
);
const dead = deadLinks(pages, { base: BASE, places: PLACES, files: [...texts, ...tools] });
dead.forEach((problem) => {
  console.error(problem);
});
process.exitCode = dead.length === 0 ? 0 : 1;
