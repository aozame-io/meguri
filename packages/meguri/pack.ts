/**
 * Writes the editor as the package for npm: `bun packages/meguri/pack.ts <folder>`. The scripts and
 * the stylesheet are those of build.ts, with type declarations for each framework. The shape is that
 * of `@najimu/ui` (packages/ui/pack.ts of najimu says why each condition of `exports` is where it is).
 */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { declarations, writeDeclarations } from '../core/declarations';
import { BROUGHT } from '../core/pack';
import core from '../core/package.json' with { type: 'json' };
import { buildDiagram } from './build';
import own from './package.json' with { type: 'json' };
import { FRAMEWORKS, SOURCES, type Framework } from './shared';

const HERE = import.meta.dir;

/** The declarations of the sources for one framework. `#jsx` is what only package.json here knows. */
async function typesFor(framework: Framework, ...entries: string[]): Promise<Map<string, string>> {
  const written = await declarations({
    root: join(HERE, 'src'),
    entries,
    condition: framework,
    external: [
      ...FRAMEWORKS.flatMap((name) => [name, `${name}/*`]),
      'react-dom',
      '@meguri-dev/core',
      '@meguri-dev/core/*',
      '@najimu/ui',
      '@najimu/ui/*',
      '#jsx/*',
      '#languages',
      '*.css',
    ],
    files: [join(HERE, '../../types/assets.d.ts')],
  });
  return new Map(
    Array.from(written, ([path, text]) => [
      path,
      text.replaceAll('#jsx/', `${SOURCES[framework]}/`),
    ]),
  );
}

/** What an app needs beside the editor: from the major version the editor is tested with. */
const since = (name: Framework): string => `>=${own.devDependencies[name].split('.')[0] ?? ''}`;

/** Two trial versions may differ in anything, and with both in an app there are two providers. */
const fitting = (tested: string): string => (tested.includes('-') ? tested : `^${tested}`);

/** Which script runs where: as in `@najimu/ui`, so that both read the same provider. */
const entry = (framework: Framework): Record<string, string> => {
  const styled = `./${framework}/index.js`;
  const server = `./${framework}.server.js`;
  const bundled = { module: styled };
  return {
    types: `./types/${framework}/index.d.ts`,
    ...(framework === 'react' ? { 'react-server': styled } : {}),
    ...(framework === 'hono' ? {} : bundled),
    ...Object.fromEntries(
      ['workerd', 'worker', 'edge-light', 'deno', 'bun', 'node'].map((name) => [name, server]),
    ),
    browser: styled,
    ...bundled,
    default: server,
  };
};

const TEXTS = ['README.md', 'LICENSE'];

export async function packDiagram(outdir: string): Promise<void> {
  // The names of the parts change with what is in them, so those of the last time would be published with the new
  await Promise.all(
    [...FRAMEWORKS, 'math', 'styles'].map((folder) =>
      rm(join(outdir, folder), { recursive: true, force: true }),
    ),
  );
  await buildDiagram(outdir);
  const [math, ...editors] = await Promise.all([
    typesFor('preact', 'math.ts', 'resvg.ts'),
    ...FRAMEWORKS.map((framework) => typesFor(framework, 'index.ts')),
  ]);
  const types = editors.flatMap((files, i) =>
    Array.from(files, ([path, text]): [string, string] => [`${FRAMEWORKS[i] ?? ''}/${path}`, text]),
  );
  await writeDeclarations(join(outdir, 'types'), new Map([...math, ...types]));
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
    files: [
      ...FRAMEWORKS.flatMap((f) => [f, `${f}.server.js`]),
      'math.js',
      'resvg.js',
      'types',
      'styles',
      'styles.css',
      ...TEXTS,
    ],
    sideEffects: ['*.css'],
    exports: {
      ...Object.fromEntries(FRAMEWORKS.map((f) => [`./${f}`, entry(f)])),
      './math': { types: './types/math.d.ts', default: './math.js' },
      './resvg': { types: './types/resvg.d.ts', default: './resvg.js' },
      './styles.css': './styles.css',
      './package.json': './package.json',
    },
    // The two are released together, and `@meguri-dev/core/internal` fits only its own version
    dependencies: { '@meguri-dev/core': version },
    // The tokens and the provider are those of Najimu: from the version the editor is tested with
    peerDependencies: {
      '@najimu/ui': fitting(own.devDependencies['@najimu/ui']),
      ...Object.fromEntries(FRAMEWORKS.map((f) => [f, since(f)])),
      // Each app with React has it: a step is drawn by the app in a place of its own
      'react-dom': since('react'),
      // The ones core is tested with. The next one of MathJax has another name and other files
      ...Object.fromEntries(BROUGHT.map((peer) => [peer, `^${core.devDependencies[peer]}`])),
    },
    peerDependenciesMeta: Object.fromEntries(
      // One of the frameworks is there anyway, and the others only in an app that uses them
      [...FRAMEWORKS, 'react-dom', ...BROUGHT].map((peer) => [peer, { optional: true }]),
    ),
  };
  await Promise.all(TEXTS.map((file) => Bun.write(join(outdir, file), Bun.file(join(HERE, file)))));
  const write = (file: string, value: object): Promise<number> =>
    Bun.write(join(outdir, file), `${JSON.stringify(value, null, 2)}\n`);
  await Promise.all([
    write('package.json', manifest),
    // As in @najimu/ui: Bun 1.5 keeps every stylesheet when `sideEffects` is a list, so each folder says it
    ...FRAMEWORKS.map((f) =>
      write(`${f}/package.json`, {
        type: 'module',
        sideEffects: false,
        imports: {
          '#languages': {
            'meguri-one-language': './readersLanguage.js',
            default: './languages.js',
          },
        },
      }),
    ),
    write('styles/package.json', { sideEffects: true }),
  ]);
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/meguri/pack.ts <folder>');
  await packDiagram(outdir);
}
