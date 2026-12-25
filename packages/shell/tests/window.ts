/**
 * Opens a small app (sample/) in a real window and sees that it reads and writes the file it was given, and nothing else.
 * `mise run test:shell`. A screen is needed; without one, run it under `xvfb-run`.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '../src/pack';

const SAMPLE = join(import.meta.dir, 'sample');
/** Opened together: each window has one of them, and knows nothing of the other. */
const NAMES = ['メモ.txt', 'other.txt'];
const FIRST = 'first';
const LONGEST = 60_000;
const expectedIn = (name: string): unknown => ({
  name,
  text: FIRST,
  isDated: true,
  again: 'written over',
  isSame: true,
  withoutWord: 403,
  wrongWord: 403,
  outside: 404,
  frame: { said: 'refused', given: false },
  hasWorker: false,
});

async function untilFound(path: string): Promise<unknown> {
  const end = Date.now() + LONGEST;
  // oxlint-disable-next-line no-restricted-syntax -- いつ書かれるか分からないので、書かれるまで待つ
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
const paths = NAMES.map((name) => join(folder, name));
const page = join(folder, 'page');
await Bun.build({ entrypoints: [join(SAMPLE, 'index.html')], outdir: page });
await Bun.write(join(page, 'manifest.webmanifest'), Bun.file(join(SAMPLE, 'manifest.webmanifest')));
const program = programIn(
  await pack({ page, outdir: join(folder, 'app'), id: 'io.example.shell' }),
);
// After the build, which may take longer than what the page takes for "just now"
await Promise.all(paths.map((path) => Bun.write(path, FIRST)));
const window = Bun.spawn([program, ...paths], {
  stdio: ['ignore', 'inherit', 'inherit'],
  // What the page stores goes with the folder
  env: { ...process.env, XDG_DATA_HOME: join(folder, 'data') },
});
try {
  const found = await Promise.all(paths.map(untilFound));
  const expected = NAMES.map((name) => expectedIn(name));
  if (Bun.deepEquals(found, expected)) console.error('shell: the window does what it should');
  else {
    console.error('expected', expected, 'found', found);
    process.exitCode = 1;
  }
} finally {
  window.kill();
  await window.exited;
  await rm(folder, { recursive: true, force: true });
}
