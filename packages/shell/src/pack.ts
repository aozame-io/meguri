/**
 * Puts a built web app and the window for it into one folder that runs on a computer like this one:
 * `<name>` (the window), `page/` (the app as it is) and `page.js` (what the window adds to it). All that is to be said of the app is in its
 * manifest already.
 */
import { chmod, cp, rm } from 'node:fs/promises';
import { join } from 'node:path';

const HOST = join(import.meta.dir, '../host');
const ENDING = process.platform === 'win32' ? '.exe' : '';

type Manifest = { name: string; short_name?: string };
export type PackOptions = {
  /** The folder with the built web app: `index.html` and `manifest.webmanifest` lie in it. */
  page: string;
  outdir: string;
  /** The window can draw a part of the page itself, with the graphics card (`packages/layer`). It is larger then. */
  layer?: boolean;
};

async function buildHost(layer: boolean): Promise<string> {
  const manifest = join(HOST, 'Cargo.toml');
  const build = ['cargo', 'build', '--release', '--locked', '--manifest-path', manifest];
  if (layer) build.push('--features', 'layer');
  const code = await Bun.spawn(build, { stdio: ['ignore', 'inherit', 'inherit'] }).exited;
  if (code !== 0) throw new Error('the window was not built');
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

/** Gives the path of the program. */
export async function pack({ page, outdir, layer = false }: PackOptions): Promise<string> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 名前が無ければ次の行で止める
  const manifest = (await Bun.file(join(page, 'manifest.webmanifest')).json()) as Partial<Manifest>;
  const name = manifest.short_name ?? manifest.name;
  if (name === undefined || manifest.name === undefined)
    throw new Error('the manifest of the app has no name');
  const [host, added] = await Promise.all([buildHost(layer), addedToPage()]);
  const program = join(
    outdir,
    `${name.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '-')}${ENDING}`,
  );
  await rm(outdir, { recursive: true, force: true });
  await cp(page, join(outdir, 'page'), { recursive: true });
  await Promise.all([
    Bun.write(join(outdir, 'page.js'), added),
    Bun.write(program, Bun.file(host)),
  ]);
  await chmod(program, 0o755);
  return program;
}
