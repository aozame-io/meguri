/**
 * Writes the addon as the package for npm: `bun packages/soroe-addon/pack.ts <folder>` (`mise run pack`). The sources as
 * they are, since soroe runs the preset with Bun and bundles the page. Only the editor is built here: a stylesheet that a
 * script imports goes on every page of a catalog, also into the stories, so the styles are a text beside it.
 */
import { rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import editor from '../meguri/package.json' with { type: 'json' };
import own from './package.json' with { type: 'json' };

const HERE = import.meta.dir;
const TEXTS = ['README.md', 'LICENSE'];

/** What the script asks for by name: soroe has to be the one of the catalog. */
const external = ['@soroe/soroe', '@meguri-dev/core', 'marked', 'preact'].flatMap((name) => [
  name,
  `${name}/*`,
]);
/** The styles of core are built in all the same. */
const coreStyles: Bun.BunPlugin = {
  name: 'the styles of core',
  setup(build) {
    build.onResolve({ filter: /^@meguri-dev\/core\/.*\.css$/u }, ({ path }) => ({
      path: fileURLToPath(import.meta.resolve(path)),
    }));
  },
};

/** The sources that are read as they are: all that the preset and the two files for the page lead to. */
async function sources(): Promise<string[]> {
  const { metafile } = await Bun.build({
    entrypoints: ['preset', 'page', 'preview'].map((name) => join(HERE, `src/${name}.ts`)),
    target: 'bun',
    external,
    metafile: true,
    plugins: [
      {
        name: 'without the editor',
        setup(build) {
          build.onResolve({ filter: /^\.\/parts$/u }, ({ path }) => ({ path, external: true }));
        },
      },
    ],
  });
  const files = Object.keys(metafile?.inputs ?? {}).map((file) => relative(HERE, resolve(file)));
  return files.filter((file) => file.startsWith('src/') && file !== 'src/styles.ts');
}

const isStyles = ({ path }: { path: string }): boolean => path.endsWith('.css');
async function writeEditor(outdir: string): Promise<void> {
  const { outputs } = await Bun.build({
    entrypoints: [join(HERE, 'src/parts.ts')],
    target: 'browser',
    minify: true,
    splitting: true,
    external,
    plugins: [coreStyles],
  });
  const styles = await Promise.all(outputs.filter(isStyles).map((file) => file.text()));
  if (styles.length === 0) throw new Error('no styles');
  await Promise.all([
    ...outputs
      .filter((file) => !isStyles(file))
      .map((file) => Bun.write(join(outdir, 'src', file.path), file)),
    Bun.write(
      join(outdir, 'src/styles.ts'),
      `export const stylesText = (): string => ${JSON.stringify(styles.join('\n'))};\n`,
    ),
  ]);
}

async function packAddon(outdir: string): Promise<void> {
  await rm(join(outdir, 'src'), { recursive: true, force: true });
  await Promise.all([
    writeEditor(outdir),
    ...[...(await sources()), ...TEXTS].map((file) =>
      Bun.write(join(outdir, file), Bun.file(join(HERE, file))),
    ),
  ]);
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
    // The three are released together. The editor and the parts of Najimu are in the script
    dependencies: {
      '@meguri-dev/core': version,
      marked: editor.dependencies.marked,
      preact: dependencies.preact,
    },
    peerDependencies,
  };
  await Bun.write(join(outdir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

const outdir = process.argv[2];
if (outdir === undefined) throw new Error('usage: bun packages/soroe-addon/pack.ts <folder>');
await packAddon(outdir);
