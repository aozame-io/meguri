/**
 * Opens the whole app in its window with a file, and sees that what is changed there comes into the file: `mise run test:native`, with
 * `--layer` for the window that draws. A screen is needed. A picture of the screen is put into `native-report/`.
 */
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { pack, programIn } from '@meguri-dev/shell';

import { buildApp } from '../../build';
import { drawing } from '../fakes';

const LONGEST = 60_000;
const REPORT = 'native-report';
const layer = process.argv.includes('--layer');
const isMac = process.platform === 'darwin';

const folder = await mkdtemp(join(tmpdir(), 'meguri-window-'));
const page = join(folder, 'page');
const path = join(folder, 'plan.drawio');
const said = join(folder, 'said.txt');

/** The app as it is, with one script more. */
async function buildPage(): Promise<void> {
  await buildApp(page);
  const built = await Bun.build({ entrypoints: [join(import.meta.dir, 'page.ts')], outdir: page });
  const [script] = built.outputs;
  if (!built.success || script === undefined) throw new Error('page.ts was not built');
  const index = Bun.file(join(page, 'index.html'));
  const html = await index.text();
  await Bun.write(
    index,
    html.replace('</body>', '<script type="module" src="./page.js"></script></body>'),
  );
}

/** As a person opens it: on a Mac that is a file given to the app, and no program with a path. */
const opening = (app: string): string[] =>
  isMac ? ['open', '-W', '-n', '--stderr', said, '-a', app, path] : [programIn(app), path];

/** A picture of the whole screen, for a person to look at. */
async function takePicture(): Promise<void> {
  const picture = join(REPORT, `${process.platform}-${layer ? 'layer' : 'page'}.png`);
  await mkdir(REPORT, { recursive: true });
  const onWindows = `Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$all = [Windows.Forms.SystemInformation]::VirtualScreen
$picture = New-Object Drawing.Bitmap $all.Width, $all.Height
[Drawing.Graphics]::FromImage($picture).CopyFromScreen($all.Location, [Drawing.Point]::Empty, $all.Size)
$picture.Save('${picture}')`;
  const ways: Partial<Record<NodeJS.Platform, string[]>> = {
    darwin: ['screencapture', '-x', picture],
    win32: ['powershell', '-NoProfile', '-Command', onWindows],
    linux: ['import', '-window', 'root', picture],
  };
  const code = await Bun.spawn(ways[process.platform] ?? [], { stderr: 'inherit' }).exited;
  if (code !== 0) console.error('no picture was taken');
}

async function untilMoved(before: string): Promise<string> {
  const end = Date.now() + LONGEST;
  // oxlint-disable-next-line no-restricted-syntax -- いつ書かれるか分からないので、書かれるまで待つ
  while (Date.now() < end) {
    // oxlint-disable-next-line no-await-in-loop -- 窓が書くのを待つ
    const text = await Bun.file(path).text();
    if (text !== before && text !== '') return text;
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await Bun.sleep(100);
  }
  throw new Error('the app did not save the file');
}

await buildPage();
const app = await pack({ page, outdir: join(folder, 'app'), id: 'io.example.meguri', layer });
const before = drawing('Plan');
await Promise.all([Bun.write(path, before), Bun.write(said, '')]);
const window = Bun.spawn(opening(app), {
  stdio: ['ignore', 'inherit', isMac ? 'inherit' : Bun.file(said)],
  // What the page stores goes with the folder
  env: { ...process.env, XDG_DATA_HOME: join(folder, 'data') },
});
/** What the app has saved. The picture is taken also where it has not. */
async function used(): Promise<string> {
  try {
    return await untilMoved(before);
  } finally {
    // The last change is on the screen a moment later
    await Bun.sleep(1000);
    await takePicture();
  }
}
try {
  const after = await used();
  const x = /<mxGeometry[^>]* x="(?<x>[\d.]+)"/u.exec(after)?.groups?.['x'];
  if (!after.includes('Plan') || x === undefined || Number(x) <= 40)
    throw new Error(`the file has something else: ${after}`);
  const words = await Bun.file(said).text();
  if (words.includes('draws all of itself')) throw new Error('the window does not draw');
  console.error('native: the app opens the file, changes it and saves it');
} finally {
  console.error(await Bun.file(said).text());
  if (isMac) Bun.spawnSync(['pkill', '-f', programIn(app)]);
  window.kill();
  await window.exited;
  await rm(folder, { recursive: true, force: true });
}
