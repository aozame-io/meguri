/**
 * Quits the app on a Mac with Command and Q while its page has something that is not saved: the person has to be asked first, as when the
 * window is closed. `mise run test:quit`. Only a Mac has a menu to quit an app, and only the system can press its keys.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '../src/pack';

const SAMPLE = join(import.meta.dir, 'sample');
const LONGEST = 30_000;

const folder = await mkdtemp(join(tmpdir(), 'shell-quit-'));
const path = join(folder, 'quit.txt');
const page = join(folder, 'page');
await Bun.build({ entrypoints: [join(SAMPLE, 'index.html')], outdir: page });
await Bun.write(join(page, 'manifest.webmanifest'), Bun.file(join(SAMPLE, 'manifest.webmanifest')));
const app = await pack({ page, outdir: join(folder, 'app'), id: 'io.example.shell' });
await Bun.write(path, 'first');
const window = Bun.spawn([programIn(app), path], { stdio: ['ignore', 'inherit', 'inherit'] });

const press = (what: string): Promise<unknown> =>
  Bun.$`osascript -e ${`tell application "System Events" to ${what}`}`.quiet();
const quit = 'keystroke "q" using command down';
async function until(name: string, isThere: () => Promise<boolean>): Promise<void> {
  const end = Date.now() + LONGEST;
  // oxlint-disable-next-line no-restricted-syntax -- いつ起きるか分からないので、起きるまで待つ
  while (Date.now() < end) {
    // oxlint-disable-next-line no-await-in-loop -- 1 つずつ見て待つ
    if (await isThere()) return;
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await Bun.sleep(100);
  }
  throw new Error(
    `not ${name}. The file has "${await Bun.file(path).text()}", and the app ${window.exitCode === null ? 'runs' : 'has ended'}`,
  );
}
const has = (text: string) => async () => (await Bun.file(path).text()) === text;
/** Until the system shows its question, of which the page knows nothing. */
const pause = (): Promise<void> => Bun.sleep(3000);

try {
  await until('ready', has('ready'));
  await pause();
  await press(quit);
  await until('asked', has('asked 1'));
  await pause();
  await press('key code 53');
  await pause();
  if (window.exitCode !== null) throw new Error('the app has ended after a no');
  await press(quit);
  await until('asked again', has('asked 2'));
  await pause();
  await press('key code 36');
  await until('ended after a yes', () => Promise.resolve(window.exitCode !== null));
  console.error('shell: the app asks before it quits');
} finally {
  window.kill();
  await window.exited;
  await rm(folder, { recursive: true, force: true });
}
