/**
 * Writes the addon as the package for npm: `bun packages/soroe-addon/pack.ts <folder>` (`mise run pack`). The sources as
 * they are, since soroe runs the preset with Bun and bundles the page.
 */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import own from './package.json' with { type: 'json' };

const HERE = import.meta.dir;
const TEXTS = ['README.md', 'LICENSE'];

async function packAddon(outdir: string): Promise<void> {
  await rm(join(outdir, 'src'), { recursive: true, force: true });
  const sources = await Array.fromAsync(new Bun.Glob('src/**/*').scan({ cwd: HERE }));
  await Promise.all(
    [...sources, ...TEXTS].map((file) => Bun.write(join(outdir, file), Bun.file(join(HERE, file)))),
  );
  const { name, version, description, keywords, license, homepage, bugs, repository } = own;
  const { dependencies, peerDependencies, exports, type } = own;
  const manifest = {
    name,
    version,
    description,
    keywords,
    license,
    type,
    homepage,
    bugs,
    repository,
    files: ['src', ...TEXTS],
    exports: { ...exports, './package.json': './package.json' },
    // The three are released together
    dependencies: { ...dependencies, '@meguri-dev/core': version, meguri: version },
    peerDependencies,
  };
  await Bun.write(join(outdir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

const outdir = process.argv[2];
if (outdir === undefined) throw new Error('usage: bun packages/soroe-addon/pack.ts <folder>');
await packAddon(outdir);
