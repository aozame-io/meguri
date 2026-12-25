/**
 * Writes the package for npm: `bun packages/core/pack.ts <folder>` (`mise run pack`). One set of scripts for browsers and
 * servers alike, as there is no framework and the CSS is a file of its own, with the type declarations.
 */
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { generateDtsBundle } from 'dts-bundle-generator';

import own from './package.json' with { type: 'json' };

const HERE = import.meta.dir;
/** The entry of the package → its source. The names are those in `exports` of package.json. */
const ENTRIES = {
  index: 'src/index.ts',
  internal: 'src/internal.ts',
  mathjax: 'src/math/mathjax.ts',
  resvg: 'src/server/resvg.ts',
} as const;
/** What an app installs only when it uses it. */
export const BROUGHT = ['mathjax-full', '@resvg/resvg-js'] as const;
const TEXTS = ['README.md', 'LICENSE'];

/** The declarations of each entry, and all it uses, in one file. */
async function declarations(): Promise<string[]> {
  // Not beside the sources as tsconfig.json: the lint would read it, and the one of the repository is stricter. Its
  // `target` is also newer than the TypeScript of dts-bundle-generator knows
  await mkdir(join(HERE, 'node_modules'), { recursive: true });
  const temp = await mkdtemp(join(HERE, 'node_modules/.types-'));
  const config = join(temp, 'tsconfig.json');
  const files = Object.values(ENTRIES).map((source) => join(HERE, source));
  try {
    await Bun.write(
      config,
      JSON.stringify({
        compilerOptions: {
          target: 'ESNext',
          lib: ['ESNext', 'DOM', 'DOM.Iterable'],
          module: 'ESNext',
          moduleResolution: 'bundler',
          strict: true,
          exactOptionalPropertyTypes: true,
          skipLibCheck: true,
          types: [],
        },
        files,
      }),
    );
    return generateDtsBundle(
      files.map((filePath) => ({ filePath, output: { noBanner: true } })),
      { preferredConfigPath: config },
    );
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

const exported = (name: keyof typeof ENTRIES): Record<string, string> => ({
  types: `./${name}.d.ts`,
  default: `./${name}.js`,
});

async function folder(path: string): Promise<string> {
  await mkdir(path, { recursive: true });
  return path;
}

export async function packCore(outdir: string): Promise<void> {
  const { outputs, success } = await Bun.build({
    entrypoints: Object.values(ENTRIES).map((source) => join(HERE, source)),
    // MathJax is loaded with the first page that has formulas, and only an app with some installs it. So it is with resvg
    external: ['mathjax-full/*', '@resvg/resvg-js'],
    splitting: true,
    naming: { entry: '[name].[ext]', chunk: 'part-[hash].[ext]' },
  });
  if (!success) throw new Error('nothing was built');
  const types = await declarations();
  // Their names change with what is in them, so the ones of the last time would stay beside the new
  // oxlint-disable-next-line no-restricted-syntax -- the files come one by one from an async iterator
  for await (const old of new Bun.Glob('part-*.js').scan({
    cwd: await folder(outdir),
    absolute: true,
  }))
    await rm(old);
  await Promise.all([
    ...outputs.map((file) => Bun.write(join(outdir, basename(file.path)), file)),
    ...Object.keys(ENTRIES).map((name, i) =>
      Bun.write(join(outdir, `${name}.d.ts`), types[i] ?? ''),
    ),
    Bun.write(join(outdir, 'stage.css'), Bun.file(join(HERE, 'src/stage.css'))),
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
    files: ['*.js', '*.d.ts', 'stage.css', ...TEXTS],
    sideEffects: ['*.css'],
    exports: {
      '.': exported('index'),
      './internal': exported('internal'),
      './math': exported('mathjax'),
      './resvg': exported('resvg'),
      './stage.css': './stage.css',
      './package.json': './package.json',
    },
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
