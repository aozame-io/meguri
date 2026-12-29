/**
 * Compiles the editor for each framework, and its CSS once for all, in the same shape as `@najimu/ui`
 * (./shared.ts, which says why): `bun packages/meguri/build.ts <folder>` writes
 *
 * - `preact/`, `react/`, `hono/`: a script for each source file, which imports its own CSS from `styles/`
 * - `preact.server.js`, `react.server.js`, `hono.server.js`: everything in one file, for what runs it
 *   without a bundler. In hono's, `DiagramStyles` draws the CSS
 * - `languages.js` and `readersLanguage.js` in each of the three folders: the words in all languages, or in that of the
 *   reader. `#languages` in the package.json of the folder (pack.ts) chooses between them
 * - `styles.css`: all the CSS in one file, to link by hand
 * - `math.js`: passes on the formulas of `@meguri-dev/core`
 *
 * `@meguri-dev/core` stays an import too: the drawing itself is there. The framework and `@najimu/ui` are brought by the
 * app, and the editor reads the locale from
 * the same provider as the app's other components. The few icons of the bar are put in, as `@najimu/ui`
 * does with its own.
 */
import { basename, join } from 'node:path';

import type { BunPlugin } from 'bun';

import { fixNames, FRAMEWORKS, SOURCES, type Framework } from './shared';
import { wordFiles } from './wordFiles';

/** How the CSS gets to the page: the editor imports its own, `DiagramStyles` draws it all, or neither. */
type Styles = 'import' | 'component' | 'none';

const SRC = join(import.meta.dir, 'src');

const compiled = (framework: Framework, styles: Styles, allCss: string): BunPlugin => ({
  name: 'compiled-diagram',
  setup(build) {
    build.onResolve({ filter: /^#jsx\/./u }, ({ path }) => ({
      path: path.replace('#jsx', SOURCES[framework]),
      external: true,
    }));
    build.onResolve({ filter: /^#najimu-ui$/u }, () => ({
      path: `@najimu/ui/${framework}`,
      external: true,
    }));
    // The CSS of the drawing. What runs without a bundler cannot import it
    build.onResolve({ filter: /^@meguri-dev\/core\/stage\.css$/u }, ({ path }) =>
      styles === 'import' ? { path, external: true } : { path, namespace: 'no-css' },
    );
    build.onLoad({ filter: /.*/u, namespace: 'no-css' }, () => ({ contents: '', loader: 'js' }));
    build.onResolve({ filter: /^@meguri-dev\/core(?:\/(?:internal|math))?$/u }, ({ path }) => ({
      path,
      external: true,
    }));
    build.onResolve({ filter: /^\.\.\/styles\//u }, ({ path }) => ({ path, external: true }));
    // What runs without a bundler has the words in all languages
    if (styles === 'import')
      build.onResolve({ filter: /^#languages$/u }, ({ path }) => ({ path, external: true }));
    build.onLoad({ filter: /\.module\.css$/u }, async ({ path }) => {
      const file = basename(path, '.module.css');
      const { names } = fixNames(file, await Bun.file(path).text());
      return {
        contents: [
          ...(styles === 'import' ? [`import '../styles/${file}.css';`] : []),
          `export default ${JSON.stringify(Object.fromEntries(names))};`,
        ].join('\n'),
        loader: 'js',
      };
    });
    build.onLoad({ filter: /\/diagramStylesText\.ts$/u }, () => ({
      contents: `export const diagramStylesText = ${JSON.stringify(styles === 'component' ? allCss : '')};`,
      loader: 'js',
    }));
  },
});

/**
 * The words of each language stay a file that is imported. With `splitting` Bun would write a list of its own chunks into the
 * script that loads one, and an app that is bundled from it would ask for files that it does not have.
 */
const apart: BunPlugin = {
  name: 'words-apart',
  setup(build) {
    build.onResolve({ filter: /^\.\/words(?:En|Ja|Zh)$/u }, ({ path }) => ({
      path: `${path}.js`,
      external: true,
    }));
  },
};

/** The files of a build: name → text. */
async function outputs(config: Bun.BuildConfig): Promise<Map<string, string>> {
  const { outputs: files } = await Bun.build(config);
  if (files.length === 0) throw new Error('nothing was built');
  return new Map(
    await Promise.all(
      files.map(async (file) => [basename(file.path), await file.text()] as [string, string]),
    ),
  );
}

const find = (glob: string): Promise<string[]> =>
  Array.fromAsync(new Bun.Glob(glob).scan({ cwd: SRC }));

/** In the layer of `@najimu/ui`, so the app's own CSS wins over both in the same way. */
const layer = (css: string): string => `@layer najimu {\n${css}\n}\n`;

/** Each CSS Module, with the class names it has in the package. */
async function pieces(): Promise<[name: string, css: string][]> {
  const files = await find('*.module.css');
  const modules = await Promise.all(
    files.map(async (path): Promise<[string, string]> => {
      const file = basename(path, '.module.css');
      return [file, fixNames(file, await Bun.file(join(SRC, path)).text()).css];
    }),
  );
  return modules.toSorted(([a], [b]) => (a < b ? -1 : 1));
}

const exportsOf = (js: string): string[] => new Bun.Transpiler({ loader: 'js' }).scan(js).exports;

/** index.js of the build that imports its CSS: only `export … from`, each part from its own file. */
function indexOf(files: ReadonlyMap<string, string>, core: ReadonlySet<string>): string {
  const left = new Set(exportsOf(files.get('index.js') ?? ''));
  const lines: string[] = [];
  files.forEach((js, file) => {
    if (file === 'index.js' || file.startsWith('chunk-')) return;
    const names = exportsOf(js).filter((name) => left.delete(name));
    if (names.length > 0) lines.push(`export { ${names.join(', ')} } from './${file}';`);
  });
  const passed = [...left].filter((name) => core.has(name));
  passed.forEach((name) => {
    left.delete(name);
  });
  if (passed.length > 0) lines.push(`export { ${passed.join(', ')} } from '@meguri-dev/core';`);
  if (left.size > 0) throw new Error(`not in a file of its own: ${[...left].join(', ')}`);
  return `${lines.toSorted().join('\n')}\n`;
}

export async function buildDiagram(outdir: string): Promise<void> {
  const write = (path: string, text: string): Promise<number> =>
    Bun.write(join(outdir, path), text);
  const [css, parts] = await Promise.all([pieces(), find('*.tsx')]);
  /** What index.ts passes on from there. */
  const core = new Set(Object.keys(await import('@meguri-dev/core')));
  const stage = await Bun.file(await Bun.resolve('@meguri-dev/core/stage.css', SRC)).text();
  const allCss = `${stage}${layer(css.map(([, text]) => text).join('\n'))}`;

  const compile = (
    framework: Framework,
    styles: Styles,
    ...files: string[]
  ): Promise<Map<string, string>> =>
    outputs({
      entrypoints: ['index.ts', ...files].map((file) => join(SRC, file)),
      external: [
        ...FRAMEWORKS.flatMap((name) => [name, `${name}/*`]),
        'react-dom',
        '@najimu/ui',
        '@najimu/ui/*',
      ],
      conditions: [framework],
      plugins: [compiled(framework, styles, allCss)],
      splitting: files.length > 0,
      naming: '[name].[ext]',
    });
  const words = outputs({
    entrypoints: ['languages', 'readersLanguage', 'wordsEn', 'wordsJa', 'wordsZh'].map((name) =>
      join(SRC, `${name}.ts`),
    ),
    plugins: [wordFiles, apart],
    naming: '[name].[ext]',
  });
  // The editor keeps its state and paints in the browser: in a React framework with server components,
  // it is for the browser
  const components = new Set([
    ...parts.map((path) => `${basename(path, '.tsx')}.js`),
    'useCanvas.js',
  ]);
  const marked = (framework: Framework, name: string, js: string): string =>
    framework === 'react' && components.has(name) ? `'use client';\n${js}` : js;
  await Promise.all([
    write('math.js', "export { mathjax } from '@meguri-dev/core/math';\n"),
    write('resvg.js', "export { resvg } from '@meguri-dev/core/resvg';\n"),
    write('styles.css', allCss),
    ...css.map(([name, text]) => write(`styles/${name}.css`, layer(text))),
    ...FRAMEWORKS.flatMap((framework) => [
      words.then((files) =>
        Promise.all(Array.from(files, ([name, js]) => write(`${framework}/${name}`, js))),
      ),
      compile(framework, framework === 'hono' ? 'component' : 'none').then((files) =>
        write(`${framework}.server.js`, files.get('index.js') ?? ''),
      ),
      compile(framework, 'import', ...parts, 'save.ts', 'useCanvas.ts').then((files) =>
        Promise.all(
          Array.from(new Map([...files, ['index.js', indexOf(files, core)]]), ([name, js]) =>
            write(`${framework}/${name}`, marked(framework, name, js)),
          ),
        ),
      ),
    ]),
  ]);
}

if (import.meta.main) {
  const outdir = process.argv[2];
  if (outdir === undefined) throw new Error('usage: bun packages/meguri/build.ts <folder>');
  await buildDiagram(outdir);
}
