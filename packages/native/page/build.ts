/** 窓に載せる画面を、1 つのフォルダーにする: `bun packages/native/page/build.ts <フォルダー>` */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { rulesIn } from '../src/rules';

const outdir = process.argv[2];
if (outdir === undefined) throw new Error('usage: bun packages/native/page/build.ts <folder>');
await rm(outdir, { recursive: true, force: true });
const built = await Bun.build({
  entrypoints: [join(import.meta.dir, 'main.ts')],
  outdir,
  target: 'browser',
  plugins: [
    {
      // The style sheet is on the page too. Bun would leave it out there when it is also read as a text
      name: 'stage-rules',
      setup(build) {
        build.onResolve({ filter: /^stage-rules$/u }, () => ({
          path: 'rules',
          namespace: 'stage',
        }));
        build.onLoad({ filter: /.*/u, namespace: 'stage' }, async () => {
          const path = await Bun.resolve('@meguri-dev/core/stage.css', import.meta.dir);
          const css = await Bun.file(path).text();
          return { contents: `export default ${JSON.stringify(rulesIn(css))}`, loader: 'js' };
        });
      },
    },
  ],
  minify: true,
  splitting: true,
  publicPath: './',
  naming: { entry: '[name].[ext]', asset: '[name]-[hash].[ext]', chunk: 'part-[hash].[ext]' },
});
if (!built.success) throw new Error('the page was not built');
await Bun.write(join(outdir, 'index.html'), Bun.file(join(import.meta.dir, 'index.html')));
