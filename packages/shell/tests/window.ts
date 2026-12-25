/**
 * Opens a small app (sample/) in a real window and sees that it reads and writes the file it was given, and nothing else.
 * `mise run test:shell`. A screen is needed; without one, run it under `xvfb-run`.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '../src/pack';

const SAMPLE = join(import.meta.dir, 'sample');
const LONGEST = 60_000;
const EXPECTED = {
  name: 'メモ.txt',
  text: 'first',
  isDated: true,
  again: 'written over',
  isSame: true,
  withoutWord: 403,
  wrongWord: 403,
  outside: 404,
  frame: { said: 'refused', given: false },
  hasWorker: false,
};

async function untilFound(path: string): Promise<unknown> {
  const end = Date.now() + LONGEST;
  while (Date.now() < end) {
    // oxlint-disable-next-line no-await-in-loop -- 窓が書くのを待つ
    const text = await Bun.file(path).text();
    if (text.startsWith('{')) return JSON.parse(text);
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await Bun.sleep(100);
  }
  throw new Error(`the page wrote nothing. The file has: ${await Bun.file(path).text()}`);
}

const folder = await mkdtemp(join(tmpdir(), 'shell-'));
const path = join(folder, EXPECTED.name);
const page = join(folder, 'page');
await Bun.build({ entrypoints: [join(SAMPLE, 'index.html')], outdir: page });
await Bun.write(join(page, 'manifest.webmanifest'), Bun.file(join(SAMPLE, 'manifest.webmanifest')));
const program = programIn(
  await pack({ page, outdir: join(folder, 'app'), id: 'io.example.shell' }),
);
// After the build, which may take longer than what the page takes for "just now"
await Bun.write(path, EXPECTED.text);
const window = Bun.spawn([program, path], {
  stdio: ['ignore', 'inherit', 'inherit'],
  // What the page stores goes with the folder
  env: { ...process.env, XDG_DATA_HOME: join(folder, 'data') },
});
try {
  const found = await untilFound(path);
  if (Bun.deepEquals(found, EXPECTED)) console.error('shell: the window does what it should');
  else {
    console.error('expected', EXPECTED, 'found', found);
    process.exitCode = 1;
  }
} finally {
  window.kill();
  await window.exited;
  await rm(folder, { recursive: true, force: true });
}
