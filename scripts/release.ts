/**
 * The version of the packages for npm, and handing them to npm. How a release goes is in RELEASING.md.
 *
 * usage: bun scripts/release.ts version <version> | stage
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import core from '../packages/core/package.json' with { type: 'json' };

/** In the order they need each other. Their folders are the same in `packages/` and in `dist/`. */
const PACKAGES = ['core', 'meguri', 'soroe-addon'];
const ROOT = join(import.meta.dir, '..');
const VERSION = /^\d+\.\d+\.\d+(?:-(?<channel>[a-z]+)\.\d+)?$/u;

function fail(message: string): never {
  console.error(`release: ${message}`);
  process.exit(1);
}

/** Only the line of the version is changed, so the form of the file stays. */
async function setVersion(version: string): Promise<void> {
  if (!VERSION.test(version)) fail('版は 0.1.0 か 0.1.0-alpha.0 の形で書きます');
  await Promise.all(
    PACKAGES.map(async (name) => {
      const file = Bun.file(join(ROOT, 'packages', name, 'package.json'));
      const text = await file.text();
      await file.write(text.replace(/^ {2}"version": "[^"]+"/mu, `  "version": "${version}"`));
    }),
  );
  // bun.lock にも版が載る
  await Bun.$`bun install`.cwd(ROOT);
}

/**
 * Only for the first release, which a trusted publisher cannot make: a token that may stage and nothing more. The file has
 * the name of the variable, and npm fills in the value itself.
 */
async function withToken(run: (env: Record<string, string>) => Promise<void>): Promise<void> {
  if ((Bun.env['NPM_STAGE_TOKEN'] ?? '') === '') {
    await run({});
    return;
  }
  const folder = await mkdtemp(join(tmpdir(), 'meguri-npm-'));
  const file = join(folder, 'npmrc');
  try {
    await Bun.write(file, `//registry.npmjs.org/:_authToken=\${NPM_STAGE_TOKEN}\n`);
    await run({ NPM_CONFIG_USERCONFIG: file });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

/** `npm stage publish` shows nothing to others until a person approves it with a second factor. */
async function stage(): Promise<void> {
  // 3 つとも同じ版（tests/versions.test.ts が見張る）。dist/ は、このタスクの前に作り直されている
  const { version } = core;
  if (version === '0.0.0') fail('先に mise run release:version で版を決めます');
  // 試しの版は、印を書かないと npm が断る。印の名前は版に書いてある（0.1.0-alpha.0 → alpha）
  const tag = VERSION.exec(version)?.groups?.['channel'] ?? 'latest';
  await withToken(async (env) => {
    // oxlint-disable-next-line no-restricted-syntax -- 順に: 途中で止まったら、残りは出さない
    for (const name of PACKAGES)
      // oxlint-disable-next-line no-await-in-loop -- 同上
      await Bun.$`npm stage publish --access public --tag ${tag}`
        .cwd(join(ROOT, 'dist', name))
        .env({ ...Bun.env, ...env });
  });
}

const [task, version] = process.argv.slice(2);
if (task === 'version' && version !== undefined) await setVersion(version);
else if (task === 'stage') await stage();
else fail('usage: bun scripts/release.ts version <version> | stage');
