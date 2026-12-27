/**
 * サンプルアプリを静的なファイルにする: `bun packages/sample-app/build.ts <フォルダ>`（`mise run build:sample`）。
 *
 * どのフォルダに置いても動くように、どのパスも相対で書く。
 */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

const SRC = join(import.meta.dir, 'src');

export async function buildSample(outdir: string): Promise<void> {
  await rm(outdir, { recursive: true, force: true });
  const built = await Bun.build({
    entrypoints: [join(SRC, 'main.tsx')],
    outdir,
    target: 'browser',
    minify: true,
    splitting: true,
    publicPath: './',
    naming: {
      entry: 'main-[hash].[ext]',
      asset: '[name]-[hash].[ext]',
      chunk: 'part-[hash].[ext]',
    },
  });
  if (!built.success) throw new Error('the sample was not built');
  const files = await Array.fromAsync(new Bun.Glob('main-*').scan({ cwd: outdir }));
  const named = (ending: string): string => {
    const found = files.find((file) => file.endsWith(ending));
    if (found === undefined) throw new Error(`no ${ending} was built`);
    return `./${found}`;
  };
  const page = await Bun.file(join(SRC, 'index.html')).text();
  await Bun.write(
    join(outdir, 'index.html'),
    page.replace('./main.css', named('.css')).replace('./main.js', named('.js')),
  );
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/sample-app/build.ts <folder>');
  await buildSample(outdir);
}
