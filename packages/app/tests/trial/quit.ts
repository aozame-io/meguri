/* oxlint-disable no-restricted-syntax, no-await-in-loop, unicorn/no-process-exit, promise/prefer-await-to-then -- main には入れない、1 度だけのためし */
/** ためし（Mac）: 保存していない図があるとき、終わる前に聞くか。アプリ全体で。 */
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '@okeru/webview';

import { buildApp } from '../../build';
import { drawing } from '../fakes';

const folder = await mkdtemp(join(tmpdir(), 'quit-'));
const page = join(folder, 'page');
await buildApp(page);
const index = Bun.file(join(page, 'index.html'));
const change = `<script type="module">
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
while (!document.title.startsWith('plan.drawio') || !document.querySelector('.meguri-canvas')) await wait(100);
const on = document.querySelector('.meguri-canvas');
on.focus();
if (!CLEAN) for (const [key, ctrlKey] of [['a', true], ['ArrowRight', false]])
  on.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true }));
</script></body>`;
const html = await index.text();
await mkdir('native-report', { recursive: true });

const system = (what: string): Promise<string> =>
  Bun.$`osascript -e ${`tell application "System Events" to ${what}`}`.nothrow().text();
const inApp = (pid: number, what: string): Promise<string> =>
  Bun.$`osascript -l JavaScript -e ${`ObjC.import('AppKit'); ${what.replaceAll('PID', String(pid))}`}`
    .nothrow()
    .text();
const ways: Record<string, (pid: number) => Promise<string>> = {
  commandQ: () => system('keystroke "q" using command down'),
  dock: (pid) =>
    inApp(pid, '$.NSRunningApplication.runningApplicationWithProcessIdentifier(PID).terminate'),
  // What a Mac sends to each app when the person logs out ("aevt/quit", with the reason "rlgo")
  logout: (pid) =>
    inApp(
      pid,
      `const code = (t) => [...t].reduce((n, c) => n * 256 + c.charCodeAt(0), 0);
const to = $.NSAppleEventDescriptor.descriptorWithProcessIdentifier(PID);
const event = $.NSAppleEventDescriptor.appleEventWithEventClassEventIDTargetDescriptorReturnIDTransactionID(code('aevt'), code('quit'), to, -1, 0);
event.setAttributeDescriptorForKeyword($.NSAppleEventDescriptor.descriptorWithEnumCode(code('rlgo')), code('why?'));
const error = Ref(); event.sendEventWithOptionsTimeoutError(1, 5, error); 'sent'`,
    ),
};
async function ends(window: Bun.Subprocess, longest: number): Promise<boolean> {
  return Promise.race([window.exited.then(() => true), Bun.sleep(longest).then(() => false)]);
}
let failed = false;
for (const [name, quit] of Object.entries(ways))
  for (const clean of [false, true]) {
    await Bun.write(index, html.replace('</body>', change.replace('CLEAN', String(clean))));
    const app = await pack({ page, outdir: join(folder, 'app'), id: 'io.example.meguri-quit' });
    const path = join(folder, 'plan.drawio');
    await Bun.write(path, drawing('Plan'));
    const window = Bun.spawn([programIn(app), path], { stdio: ['ignore', 'inherit', 'inherit'] });
    await Bun.sleep(12_000);
    const said = [await quit(window.pid)];
    if (!clean) said.push(await quit(window.pid), await quit(window.pid));
    const endedAtOnce = await ends(window, 5000);
    let result = String(endedAtOnce);
    if (clean) {
      failed ||= !endedAtOnce;
    } else {
      await Bun.$`screencapture -x native-report/${name}.png`.nothrow().quiet();
      await system('key code 53');
      const endedAfterNo = await ends(window, 4000);
      await quit(window.pid);
      await Bun.sleep(4000);
      await system('key code 36');
      const endedAfterYes = await ends(window, 8000);
      result = `${result} afterNo=${endedAfterNo} afterYes=${endedAfterYes}`;
      failed ||= endedAtOnce || endedAfterNo || !endedAfterYes;
    }
    console.error('QUIT', name, clean ? 'nothing to lose' : 'not saved', `ended=${result}`, said);
    window.kill(9);
    await window.exited;
  }
process.exit(failed ? 1 : 0);
