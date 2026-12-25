/**
 * 入れる前に試せるページを、1 つの HTML にする: `bun packages/demo/build.ts <フォルダ>`（`mise run build:demo`）。
 *
 * スクリプトもスタイルも中に書くので、サーバーが無くても、ファイルをそのままブラウザーで開ける
 * （`file:` で開いたページは、別のファイルのモジュールを読めない）。
 */
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const SRC = join(import.meta.dir, 'src');

/** 束ねて配る Preact のライセンス。LICENSE は `exports` に無いので、package.json の隣から取る。 */
async function license(): Promise<string> {
  const manifest = await Bun.resolve('preact/package.json', import.meta.dir);
  return Bun.file(join(dirname(manifest), 'LICENSE')).text();
}

export async function buildDemo(outdir: string): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  const built = await Bun.build({
    entrypoints: [join(SRC, 'main.ts')],
    target: 'browser',
    minify: true,
  });
  if (!built.success) throw new Error('the demo was not built');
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
  const html = page
    .replace('<html', () => `<!--\npreact (https://preactjs.com)\n\n${preact}-->\n<html`)
    .replace('<style></style>', () => `<style>${inStyle}</style>`)
    .replace('<script type="module"></script>', () => `<script type="module">${inScript}</script>`);
  await Bun.write(join(outdir, 'index.html'), html);
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/demo/build.ts <folder>');
  await buildDemo(outdir);
}
