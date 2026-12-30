/**
 * 図を見るための 1 つの HTML を作る: `bun packages/page/build.ts <図のファイル> <書き出す先.html>`（`mise run page`）。
 *
 * スクリプトもスタイルも中に書くので、Claude のアーティファクトでも、Codex のアプリでも、ファイルのままでも開ける。
 */
import { basename, dirname, join } from 'node:path';

import type { BunPlugin } from 'bun';

import { pageWith } from './fill';

const SRC = join(import.meta.dir, 'src');

/** 束ねて配る Preact のライセンス。LICENSE は `exports` に無いので、package.json の隣から取る。 */
async function license(): Promise<string> {
  const manifest = await Bun.resolve('preact/package.json', import.meta.dir);
  return Bun.file(join(dirname(manifest), 'LICENSE')).text();
}

/** GPU で描くプログラム（700 KB）は入れない。無いときと同じく、SVG で描く。 */
const withoutPainter: BunPlugin = {
  name: 'without-painter',
  setup(build) {
    build.onLoad({ filter: /[/\\]painter[/\\]brush\.ts$/u }, () => ({
      contents: 'export const brushFor = async () => undefined;',
      loader: 'js',
    }));
  },
};

/** 図の入っていないページ。図は `pageWith` で入れる。 */
export async function buildPage(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [join(SRC, 'main.ts')],
    target: 'browser',
    minify: true,
    plugins: [withoutPainter],
  });
  if (!built.success) throw new Error('the page was not built');
  const only = (ending: string): Bun.BuildArtifact => {
    const [found, ...others] = built.outputs.filter(({ path }) => path.endsWith(ending));
    if (found === undefined || others.length > 0) throw new Error(`not one ${ending} was built`);
    return found;
  };
  const [page, script, styles, preact] = await Promise.all([
    Bun.file(join(SRC, 'index.html')).text(),
    only('.js').text(),
    only('.css').text(),
    license(),
  ]);
  // 文字列の中の閉じタグで、HTML がそこで切れないようにする
  const inScript = script.replaceAll(/<(?=\/script|!--)/giu, String.raw`\x3C`);
  const inStyle = styles.replaceAll(/<(?=\/style)/giu, String.raw`\3C `);
  // 置き換える文字の `$` に意味を持たせないように、関数で渡す
  return page
    .replace('<style></style>', () => `<style>${inStyle}</style>`)
    .replace('<script type="module"></script>', () => `<script type="module">${inScript}</script>`)
    .replace('</html>', () => `</html>\n<!--\npreact (https://preactjs.com)\n\n${preact}-->`);
}

if (import.meta.main) {
  const [from, to] = process.argv.slice(2);
  if (from === undefined || to === undefined)
    throw new Error('usage: bun packages/page/build.ts <drawing> <page.html>');
  const text = await Bun.file(from).text();
  await Bun.write(to, pageWith(await buildPage(), { text, name: basename(from) }));
}
