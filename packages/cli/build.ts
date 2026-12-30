/**
 * AI が使う道具を、1 つの JavaScript にする: `bun packages/cli/build.ts <フォルダ>`（`mise run build:cli`）。
 *
 * クラウドの環境では、何かを入れられるとは限らない。ファイルを 1 つ置けば動くように、PNG を描く WebAssembly も
 * アイコンも中に入れる。
 */
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress } from 'node:zlib';

import { buildPage } from '../page/build';

const HERE = import.meta.dir;
const NAME = 'meguri.mjs';

/** 圧縮して文字にし、使うときに戻す（src/packed.ts） */
const packed = async (bytes: Uint8Array | string): Promise<string> => {
  const small = await promisify(brotliCompress)(bytes);
  return JSON.stringify(small.toString('base64'));
};

/** 束ねて配る、他の人のコードと絵のライセンス */
async function licenses(): Promise<string> {
  const aws = join(dirname(await Bun.resolve('@meguri-dev/aws-icons/package.json', HERE)), 'icons');
  const [credit, icons] = await Promise.all(
    ['README.md', 'LICENSE'].map((file) => Bun.file(join(aws, file)).text()),
  );
  return [
    '@resvg/resvg-wasm (https://github.com/thx/resvg-js), MPL-2.0: https://www.mozilla.org/MPL/2.0/',
    `aws-icons-for-plantuml (https://github.com/awslabs/aws-icons-for-plantuml)\n\n${credit ?? ''}\n\n${icons ?? ''}`,
  ].join('\n\n');
}

export async function buildCli(outdir: string): Promise<string> {
  await rm(outdir, { recursive: true, force: true });
  const program = await Bun.resolve('@resvg/resvg-wasm/index_bg.wasm', HERE);
  const [resvg, page] = await Promise.all([
    Bun.file(program).bytes().then(packed),
    buildPage().then(packed),
  ]);
  const built = await Bun.build({
    entrypoints: [join(HERE, 'src/main.ts')],
    target: 'node',
    format: 'esm',
    minify: { syntax: true, whitespace: true },
    define: { RESVG: resvg, PAGE: page },
  });
  const [script, ...others] = built.outputs;
  if (!built.success || script === undefined || others.length > 0)
    throw new Error('the tool was not built as one file');
  const file = join(outdir, NAME);
  const text = await script.text();
  await Promise.all([
    Bun.write(file, `#!/usr/bin/env node\n${text}`),
    Bun.write(join(outdir, 'licenses.txt'), await licenses()),
  ]);
  return file;
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/cli/build.ts <folder>');
  await buildCli(outdir);
}
