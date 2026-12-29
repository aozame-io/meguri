/**
 * Builds what the diagram editor does in Rust as WebAssembly, and puts it as text into `packages/core/src`: the sums
 * (`packages/core/engine`), and what paints with the graphics card (`packages/core/painter`). Those files are committed: the catalogs,
 * the tests and the package read them, and nobody who does not change the Rust code needs Rust.
 *
 * usage: bun scripts/diagramEngine.ts <build | check> <engine | painter>
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

import { crateLicenses } from './crateLicenses';

const CORE = join(import.meta.dir, '../packages/core');
const TARGET = 'wasm32-unknown-unknown';

const [task = '', name = ''] = process.argv.slice(2);
if (!['build', 'check'].includes(task) || !['engine', 'painter'].includes(name)) {
  console.error('usage: bun scripts/diagramEngine.ts <build | check> <engine | painter>');
  process.exit(1);
}
const crate = join(CORE, name);
const cargoHome = process.env['CARGO_HOME'] ?? join(homedir(), '.cargo');

/** Its text as a module, with the program in it. */
const programModule = (bytes: Uint8Array): string =>
  `/** Made by \`mise run build:${name}\` from \`packages/core/${name}\`. Not to be edited. */
export const WASM =
  '${Buffer.from(bytes).toString('base64')}';
`;

async function compiled(): Promise<string> {
  await Bun.$`rustup toolchain install`.cwd(crate).quiet();
  await Bun.$`rustup target add ${TARGET}`.cwd(crate).quiet();
  // The paths of this machine would otherwise be in the file, and make it another one on the next
  const flags = [`--remap-path-prefix=${crate}=${name}`];
  if (name === 'painter')
    flags.push(`--remap-path-prefix=${cargoHome}=cargo`, '-Ctarget-feature=+simd128');
  await Bun.$`cargo build --release --locked --target ${TARGET}`.cwd(crate).env({
    ...process.env,
    RUSTFLAGS: flags.join(' '),
  });
  return join(crate, `target/${TARGET}/release/meguri_${name}.wasm`);
}

/** Writes the part in JavaScript that a page calls the program by. The tool has to be of the version that the program was made with. */
async function bound(program: string): Promise<Map<string, string>> {
  const lock = await Bun.file(join(crate, 'Cargo.lock')).text();
  const version = /name = "wasm-bindgen"\nversion = "(?<version>[^"]+)"/u.exec(lock)?.groups?.[
    'version'
  ];
  if (version === undefined) throw new Error('painter: no wasm-bindgen in Cargo.lock');
  const tools = join(crate, 'target/tools');
  await Bun.$`cargo install --locked --quiet --root ${tools} --version ${version} wasm-bindgen-cli`;
  // Not beside the sources, where the checks of the types would find it
  const out = await mkdtemp(join(tmpdir(), 'meguri-painter-'));
  await Bun.$`${join(tools, 'bin/wasm-bindgen')} ${program} --target web --omit-default-module-path --out-dir ${out} --out-name glue`;
  const [script, types, bytes] = await Promise.all([
    Bun.file(join(out, 'glue.js')).text(),
    Bun.file(join(out, 'glue.d.ts')).text(),
    Bun.file(join(out, 'glue_bg.wasm')).bytes(),
  ]);
  await rm(out, { recursive: true });
  return new Map([
    ['glue.js', `// @ts-nocheck\n${script}`],
    ['glue.d.ts', types],
    ['wasm.ts', programModule(bytes)],
    // Beside package.json, where it is in the package too
    ['../../licenses.txt', await crateLicenses(crate, TARGET, cargoHome)],
  ]);
}

const program = await compiled();
const files =
  name === 'painter'
    ? await bound(program)
    : new Map([['wasm.ts', programModule(await Bun.file(program).bytes())]]);
const folder = join(CORE, 'src', name);
if (task === 'build') {
  await Promise.all(files.entries().map(([file, text]) => Bun.write(join(folder, file), text)));
  console.log(`${name}: ${String(files.get('wasm.ts')?.length)} letters`);
} else {
  const isSame = await Promise.all(
    files
      .entries()
      .map(async ([file, text]) => (await Bun.file(join(folder, file)).text()) === text),
  );
  if (isSame.includes(false)) {
    console.error(
      `${name}: src/${name} は今の Rust から作ったものではありません。mise run build:${name} で作り直してください`,
    );
    process.exit(1);
  }
}
