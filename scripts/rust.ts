/**
 * Formats, lints and tests the Rust code of the repository. Without any Rust file it does nothing,
 * and installs nothing; the first `.rs` or `Cargo.toml` turns every check on.
 *
 * usage: bun scripts/rust.ts <fmt | fmt:check | lint | test>
 */
import { dirname } from 'node:path';

/** The rules shared by the repositories of aozame-io. */
const SHARED = 'node_modules/@aozame/dev-tools';

/** `Cargo.lock` has to be committed and up to date, as bun.lock in CI. */
const EVERYTHING = ['--workspace', '--all-features', '--locked'];

function fail(message: string): never {
  console.error(`rust: ${message}`);
  process.exit(1);
}

async function run(command: readonly string[]): Promise<void> {
  const code = await Bun.spawn([...command], { stdio: ['ignore', 'inherit', 'inherit'] }).exited;
  if (code !== 0) process.exit(code);
}

/** The files of the repository, also those not yet added to git, without what .gitignore names. */
async function rustFiles(): Promise<string[]> {
  const list =
    await Bun.$`git ls-files -z --cached --others --exclude-standard -- '*.rs' 'Cargo.toml' '**/Cargo.toml'`.text();
  // (a file that was deleted but not yet committed is still in the list)
  const files = list.split('\0').filter((file) => file !== '');
  const there = await Promise.all(files.map((file) => Bun.file(file).exists()));
  return files.filter((_, index) => there[index] === true);
}

/** True when a Cargo.toml is beside the file or above it. */
function inCrate(file: string, manifests: ReadonlySet<string>): boolean {
  // oxlint-disable-next-line no-restricted-syntax -- 上のフォルダへ 1 つずつ上がる
  for (let folder = dirname(file); ; folder = dirname(folder)) {
    if (manifests.has(folder)) return true;
    if (folder === '.') return false;
  }
}

/** The manifests to give to cargo: one for each workspace, however many crates it has. */
async function workspaces(manifests: readonly string[]): Promise<string[]> {
  const roots = await Promise.all(
    manifests.map(async (manifest) => {
      const found =
        await Bun.$`cargo locate-project --workspace --message-format plain --manifest-path ${manifest}`.text();
      return found.trim();
    }),
  );
  return [...new Set(roots)].toSorted();
}

/**
 * The window (packages/shell) and what it draws (packages/layer) are built on the web view of the system. On a Linux without its
 * files they are left to CI, so that the rest can be checked.
 */
async function canBuild(manifest: string): Promise<boolean> {
  if (!/\/packages\/(?:shell|layer)\//u.test(manifest)) return true;
  if (process.platform !== 'linux' || process.env['CI'] !== undefined) return true;
  const found = await Bun.$`pkg-config --exists webkit2gtk-4.1`.nothrow().quiet();
  if (found.exitCode === 0) return true;
  console.warn(`rust: libwebkit2gtk-4.1-dev が無いので ${manifest} は CI に任せます`);
  return false;
}

const task = process.argv[2] ?? '';
if (!['fmt', 'fmt:check', 'lint', 'test'].includes(task)) {
  fail('usage: bun scripts/rust.ts <fmt | fmt:check | lint | test>');
}

const files = await rustFiles();
if (files.length === 0) process.exit(0);

const sources = files.filter((file) => file.endsWith('.rs'));
const manifests = files.filter((file) => !file.endsWith('.rs'));
const crates = new Set(manifests.map((manifest) => dirname(manifest)));
// cargo が読まないファイルは、検査も試験も黙って抜ける
const outside = sources.filter((file) => !inCrate(file, crates));
if (outside.length > 0) fail(`Cargo.toml の無い所に .rs があります: ${outside.join(', ')}`);

if (Bun.which('rustup') === null) {
  fail('rustup が要ります（https://rustup.rs）。版と道具は rust-toolchain.toml から入ります');
}
await run(['rustup', 'toolchain', 'install']);

if (task === 'fmt' || task === 'fmt:check') {
  // `cargo fmt` は mod で辿れるファイルしか見ないので、一覧を渡す
  const check = task === 'fmt:check' ? ['--check'] : [];
  if (sources.length > 0)
    await run(['rustfmt', ...check, '--config-path', `${SHARED}/rustfmt.toml`, ...sources]);
} else {
  // What clippy stops besides its defaults. Given to cargo and not written in each Cargo.toml (`[lints]`),
  // so that a new crate cannot leave it out
  const args = await Bun.file(`${SHARED}/clippy.args`).text();
  const lints = args.split('\n').filter((line) => line !== '');
  // oxlint-disable-next-line no-restricted-syntax -- 順に: cargo は 1 つで全部のコアを使う
  for (const manifest of await workspaces(manifests)) {
    // oxlint-disable-next-line no-await-in-loop -- 一瞬で終わる
    if (!(await canBuild(manifest))) continue;
    const where = ['--manifest-path', manifest, ...EVERYTHING];
    const command =
      task === 'lint' ? ['clippy', ...where, '--all-targets', '--', ...lints] : ['test', ...where];
    // oxlint-disable-next-line no-await-in-loop -- 順に: cargo は 1 つで全部のコアを使う
    await run(['cargo', ...command]);
  }
}
