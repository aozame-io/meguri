/**
 * Writes the package for npm: `bun packages/core/pack.ts <folder>` (`mise run pack`). One set of scripts for browsers and
 * servers alike, as there is no framework and the CSS is a file of its own, with the type declarations.
 */
import { mkdir, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { declarations, writeDeclarations } from './declarations';
import own from './package.json' with { type: 'json' };

const HERE = import.meta.dir;
/** The entry of the package → its source. The names are those in `exports` of package.json. */
const ENTRIES = {
  index: 'src/index.ts',
  internal: 'src/internal.ts',
  later: 'src/later.ts',
  mathjax: 'src/math/mathjax.ts',
  resvg: 'src/server/resvg.ts',
} as const;
/** What an app installs only when it uses it. */
export const BROUGHT = ['mathjax-full', '@resvg/resvg-js'] as const;
/** Loaded with the first page that has formulas, and only an app with some installs MathJax. So it is with resvg. */
const EXTERNAL = ['mathjax-full/*', '@resvg/resvg-js', 'marked', 'valibot'];
/** The license of HarfBuzz, which cuts fonts, is with them. */
const TEXTS = ['README.md', 'LICENSE', 'harfbuzz.txt'];
/** Of the crates in the program that paints with the graphics card, which is among the scripts. */
const LICENSES = 'licenses.txt';

const exported = (name: keyof typeof ENTRIES): Record<string, string> => ({
  types: ENTRIES[name].replace('src/', './types/').replace(/\.ts$/u, '.d.ts'),
  default: `./${name}.js`,
});

/**
 * The files that `index.ts` passes on, each with a script of its own that no app imports by name. So `index.js` has only the names
 * in it, and a bundler takes no more than what an app uses: a page that shows a drawing comes without the editor.
 */
async function parts(): Promise<string[]> {
  const index = await Bun.file(join(HERE, ENTRIES.index)).text();
  return new Bun.Transpiler({ loader: 'ts' })
    .scanImports(index)
    .map(({ path }) => `${path.replace('./', 'src/')}.ts`);
}

async function folder(path: string): Promise<string> {
  await mkdir(path, { recursive: true });
  return path;
}

export async function packCore(outdir: string): Promise<void> {
  const { outputs, success } = await Bun.build({
    entrypoints: [...Object.values(ENTRIES), ...(await parts())].map((source) =>
      join(HERE, source),
    ),
    external: EXTERNAL,
    splitting: true,
    naming: { entry: '[name].[ext]', chunk: 'part-[hash].[ext]' },
  });
  if (!success) throw new Error('nothing was built');
  const types = await declarations({
    root: join(HERE, 'src'),
    entries: Object.values(ENTRIES).map((source) => source.replace('src/', '')),
    external: EXTERNAL,
  });
  // Many names change with what is in them, so the ones of the last time would stay beside the new
  // oxlint-disable-next-line no-restricted-syntax -- the files come one by one from an async iterator
  for await (const old of new Bun.Glob('*.js').scan({
    cwd: await folder(outdir),
    absolute: true,
  }))
    await rm(old);
  await Promise.all([
    ...outputs.map((file) => Bun.write(join(outdir, basename(file.path)), file)),
    writeDeclarations(join(outdir, 'types'), types),
    Bun.write(join(outdir, 'stage.css'), Bun.file(join(HERE, 'src/stage.css'))),
    Bun.write(join(outdir, LICENSES), Bun.file(join(HERE, LICENSES))),
    ...TEXTS.map((file) => Bun.write(join(outdir, file), Bun.file(join(HERE, file)))),
  ]);
  const { name, version, description, keywords, license, homepage, bugs, repository } = own;
  const manifest = {
    name,
    version,
    description,
    keywords,
    license,
    type: 'module',
    homepage,
    bugs,
    repository,
    files: ['*.js', 'types', 'stage.css', LICENSES, ...TEXTS],
    sideEffects: ['*.css'],
    exports: {
      '.': exported('index'),
      './internal': exported('internal'),
      './later': exported('later'),
      './math': exported('mathjax'),
      './resvg': exported('resvg'),
      './stage.css': './stage.css',
      './package.json': './package.json',
    },
    dependencies: own.dependencies,
    // The next one of MathJax has another name and other files
    peerDependencies: Object.fromEntries(
      BROUGHT.map((peer) => [peer, `^${own.devDependencies[peer]}`]),
    ),
    peerDependenciesMeta: Object.fromEntries(BROUGHT.map((peer) => [peer, { optional: true }])),
  };
  await Bun.write(join(outdir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/core/pack.ts <folder>');
  await packCore(outdir);
}
