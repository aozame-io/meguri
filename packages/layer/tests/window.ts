/**
 * Opens a small page (sample/) in a real window that draws, and sees that the drawing knows what lies where. `mise run test:layer`. A screen
 * is needed, and something that draws: a graphics card, or a program in its place (`mesa-vulkan-drivers` on Linux).
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '@meguri-dev/shell';

const SAMPLE = join(import.meta.dir, 'sample');
const LONGEST = 60_000;
const EXPECTED = { onSquare: 'pointerdown square', beside: 'pointerdown nothing' };

async function untilWritten(path: string): Promise<unknown> {
  const end = Date.now() + LONGEST;
  // oxlint-disable-next-line no-restricted-syntax -- いつ書かれるか分からないので、書かれるまで待つ
  while (Date.now() < end) {
    // oxlint-disable-next-line no-await-in-loop -- 窓が書くのを待つ
    const text = await Bun.file(path).text();
    if (text !== '') return JSON.parse(text);
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await Bun.sleep(100);
  }
  throw new Error('the page wrote nothing');
}

const folder = await mkdtemp(join(tmpdir(), 'layer-'));
const path = join(folder, 'found.json');
const page = join(folder, 'page');
await Bun.build({ entrypoints: [join(SAMPLE, 'index.html')], outdir: page });
await Bun.write(join(page, 'manifest.webmanifest'), Bun.file(join(SAMPLE, 'manifest.webmanifest')));
const program = programIn(
  await pack({ page, outdir: join(folder, 'app'), id: 'io.example.layer', layer: true }),
);
await Bun.write(path, '');
const window = Bun.spawn([program, path], {
  stdio: ['ignore', 'inherit', 'inherit'],
  // What the page stores goes with the folder
  env: { ...process.env, XDG_DATA_HOME: join(folder, 'data') },
});
try {
  const found = await untilWritten(path);
  if (Bun.deepEquals(found, EXPECTED)) console.error('layer: the drawing does what it should');
  else {
    console.error('expected', EXPECTED, 'found', found);
    process.exitCode = 1;
  }
} finally {
  window.kill();
  await window.exited;
  await rm(folder, { recursive: true, force: true });
}
