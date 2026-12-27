/* oxlint-disable no-restricted-syntax, no-await-in-loop, unicorn/no-process-exit -- main には入れない、1 度だけのためし */
/** ためし: 前の窓で保存したものが、新しい窓で見えるか。 */
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack as before } from '@meguri-dev/shell';
import { pack as after, programIn } from '@okeru/webview';

const id = 'io.github.aozame-io.meguri';
const folder = await mkdtemp(join(tmpdir(), 'keep-'));
const page = join(folder, 'page');
const data = join(folder, 'data');
await Bun.write(join(page, 'manifest.webmanifest'), '{"name":"meguri","short_name":"meguri"}');
await Bun.write(
  join(page, 'index.html'),
  `<!doctype html><title>keep</title><script type="module">
const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const open = indexedDB.open('meguri', 1);
open.onupgradeneeded = () => open.result.createObjectStore('drafts');
const base = await done(open);
launchQueue.setConsumer(async ({ files: [file] }) => {
  const word = await (await file.getFile()).text();
  const draft = await done(base.transaction('drafts').objectStore('drafts').get('a'));
  const found = { from: location.origin, local: localStorage.getItem('a'), draft: draft ?? null };
  localStorage.setItem('a', word);
  await done(base.transaction('drafts', 'readwrite').objectStore('drafts').put(word, 'a'));
  const to = await file.createWritable();
  await to.write(JSON.stringify(found));
  await to.close();
});
</script>`,
);
async function look(what: string, app: string): Promise<void> {
  const path = join(folder, `${what}.txt`);
  await Bun.write(path, what);
  const window = Bun.spawn([programIn(app), path], {
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, XDG_DATA_HOME: data, LOCALAPPDATA: data },
  });
  const end = Date.now() + 40_000;
  let text = what;
  while (Date.now() < end && !text.startsWith('{')) {
    await Bun.sleep(200);
    text = await Bun.file(path).text();
  }
  await Bun.sleep(4000);
  if (process.platform === 'win32') Bun.spawnSync(['taskkill', '/PID', String(window.pid), '/T']);
  else window.kill();
  await Promise.race([window.exited, Bun.sleep(5000)]);
  window.kill(9);
  await window.exited;
  await Bun.sleep(2000);
  console.error('KEEP', what, text);
}
const old = await before({ page, outdir: join(folder, 'old'), id });
const now = await after({ page, outdir: join(folder, 'new'), id });
await look('old-1', old);
await look('old-2', old);
await look('new-1', now);
await look('new-2', now);
if (process.platform === 'darwin') {
  console.error('KEEP home', homedir());
} else {
  console.error('KEEP folders', await readdir(data));
  await rm(join(data, id), { recursive: true });
  await cp(join(data, 'meguri'), join(data, id), { recursive: true });
  await look('new-after-copy', now);
}
process.exit(0);
