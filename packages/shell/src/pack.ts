/**
 * Puts a built web app and the window for it into one folder that runs on a computer like this one:
 * `<name>` (the window), `page/` (the app as it is) and `page.js` (what the window adds to it). On a Mac they lie in `<name>.app`. All that is to be
 * said of the app is in its manifest already.
 */
import { chmod, cp, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { icnsOf, plistFor, type Manifest } from './macApp';

const HOST = join(import.meta.dir, '../host');
const ENDING = process.platform === 'win32' ? '.exe' : '';

export type PackOptions = {
  /** The folder with the built web app: `index.html` and `manifest.webmanifest` lie in it. */
  page: string;
  outdir: string;
  /** What the app is called among all apps, such as `io.example.app`. */
  id: string;
  version?: string;
  /** The window can draw a part of the page itself, with the graphics card (`packages/layer`). It is larger then. */
  layer?: boolean;
};

async function buildHost(layer: boolean): Promise<string> {
  const manifest = join(HOST, 'Cargo.toml');
  const build = ['cargo', 'build', '--release', '--locked', '--manifest-path', manifest];
  if (layer) build.push('--features', 'layer');
  await run(build, 'the window was not built');
  const target = process.env['CARGO_TARGET_DIR'] ?? join(HOST, 'target');
  return join(target, 'release', `shell-host${ENDING}`);
}

/** Built each time: it is small, and has to go with the window. */
export async function addedToPage(): Promise<string> {
  const built = await Bun.build({
    entrypoints: [join(import.meta.dir, 'page.ts')],
    target: 'browser',
    minify: { whitespace: true, syntax: true },
  });
  const [script] = built.outputs;
  if (!built.success || script === undefined) throw new Error('page.ts was not built');
  return script.text();
}

/** The pictures for the icon, by their size. One that the system cuts to a form has too much room around it. */
async function picturesOf(
  page: string,
  { icons = [] }: Manifest,
): Promise<Map<string, Uint8Array>> {
  const whole = icons.filter(({ purpose = 'any' }) => purpose.split(' ').includes('any'));
  return new Map(
    await Promise.all(
      whole.map(async ({ src, sizes = '' }): Promise<[string, Uint8Array]> => [
        sizes,
        await Bun.file(join(page, src)).bytes(),
      ]),
    ),
  );
}

async function run(command: readonly string[], failed: string): Promise<void> {
  const code = await Bun.spawn([...command], { stdio: ['ignore', 'inherit', 'inherit'] }).exited;
  if (code !== 0) throw new Error(failed);
}

/** Gives the path of what is to be opened: the program, or on a Mac the app with it. */
export async function pack({
  page,
  outdir,
  id,
  version = '0.0.0',
  layer = false,
}: PackOptions): Promise<string> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 名前が無ければ次の行で止める
  const manifest = (await Bun.file(join(page, 'manifest.webmanifest')).json()) as Manifest;
  const name = (manifest.short_name ?? manifest.name) as string | undefined;
  if (name === undefined || (manifest.name as string | undefined) === undefined)
    throw new Error('the manifest of the app has no name');
  const program = name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '-');
  const [host, added] = await Promise.all([buildHost(layer), addedToPage()]);
  await rm(outdir, { recursive: true, force: true });
  const lay = async (inside: string, executable: string): Promise<void> => {
    await cp(page, join(inside, 'page'), { recursive: true });
    await Promise.all([
      Bun.write(join(inside, 'page.js'), added),
      Bun.write(executable, Bun.file(host)),
    ]);
    await chmod(executable, 0o755);
  };
  if (process.platform !== 'darwin') {
    const executable = join(outdir, `${program}${ENDING}`);
    await lay(outdir, executable);
    return executable;
  }
  const app = join(outdir, `${name}.app`);
  const contents = join(app, 'Contents');
  await lay(join(contents, 'Resources'), join(contents, 'MacOS', program));
  const icon = icnsOf(await picturesOf(page, manifest));
  await Promise.all([
    Bun.write(join(contents, 'Info.plist'), plistFor(manifest, { id, version, program })),
    Bun.write(join(contents, 'Resources/icon.icns'), icon),
  ]);
  // Signed by nobody: enough for the Mac that made it, and what others need before they open it at all
  await run(['codesign', '--force', '--sign', '-', app], 'the app was not signed');
  return app;
}
/** The program in what `pack` made. */
export const programIn = (packed: string): string =>
  packed.endsWith('.app')
    ? join(
        packed,
        'Contents/MacOS',
        basename(packed, '.app')
          .toLowerCase()
          .replaceAll(/[^\p{L}\p{N}]+/gu, '-'),
      )
    : packed;
