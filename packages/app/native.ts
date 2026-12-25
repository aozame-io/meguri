/**
 * アプリを、自分の窓で開くプログラムにする: `bun packages/app/native.ts <フォルダ>`（`mise run build:native`）。
 *
 * 中身は build.ts が作るものと同じで、1 行も変えない。窓は packages/shell。`--layer` を付けると、図だけを窓が Rust で描く
 * （packages/layer、`mise run build:native:layer`）。
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack } from '@meguri-dev/shell';

import { buildApp } from './build';

const [outdir, flag] = process.argv.slice(2);
if (outdir === undefined) throw new Error('usage: bun packages/app/native.ts <folder> [--layer]');
const page = await mkdtemp(join(tmpdir(), 'meguri-page-'));
try {
  await buildApp(page);
  const id = 'io.github.aozame-io.meguri';
  console.error(await pack({ page, outdir, id, layer: flag === '--layer' }));
} finally {
  await rm(page, { recursive: true, force: true });
}
