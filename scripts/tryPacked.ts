/**
 * Installs what `mise run pack` wrote into an empty project, as from npm, and uses it there: types and a bundle for each
 * framework, a page drawn on a server, a catalog of Soroe with the addon, and the apps in `examples/`. The tests of `packages/` put the folders
 * in place by hand, so a file or a dependency that the manifests leave out shows only here.
 *
 * usage: bun scripts/tryPacked.ts
 */
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import example from '../examples/react/package.json' with { type: 'json' };
import flowExample from '../examples/workflow/package.json' with { type: 'json' };
import root from '../package.json' with { type: 'json' };
import core from '../packages/core/package.json' with { type: 'json' };
import editor from '../packages/meguri/package.json' with { type: 'json' };
import addon from '../packages/soroe-addon/package.json' with { type: 'json' };

const ROOT = join(import.meta.dir, '..');
const JSX = { react: 'react', preact: 'preact', hono: 'hono/jsx' } as const;
type Framework = keyof typeof JSX;
const FRAMEWORKS = ['react', 'preact', 'hono'] as const satisfies Framework[];

const plan = (framework: Framework): string => `/** @jsxImportSource ${JSX[framework]} */
import { DiagramCanvas, DiagramEditor, diagramFromForm, diagramFromText, DiagramView, FormFields, formOf, StepButton, useCanvas } from 'meguri/${framework}';

const drawing = diagramFromText('flowchart LR\\n  a[Cart] --> b[Pay]');
const steps = [{ name: 'approval', title: 'Approval' }];
export const Plan = () => (
  <DiagramEditor
    label="Order"
    defaultDiagram={drawing}
    workflow={{ steps, settings: (step, change) => <button onClick={() => change({ text: 'Lead' })}>{step.text}</button> }}
  />
);
export const Seen = () => <DiagramView label="Order" diagram={drawing} states={{ a: { fill: '#d5e8d4', says: 'Done' } }} onPress={({ id }) => { location.hash = id; }} />;

const form = diagramFromForm([{ id: 'who', kind: 'approval', text: 'Who' }], { steps });
export const Maker = () => {
  const canvas = useCanvas();
  return (
    <>
      <StepButton canvas={canvas} kind="approval">Add</StepButton>
      <DiagramCanvas label="Form" canvas={canvas} defaultDiagram={form} workflow={{ steps }} content={({ text }) => <b>{text}</b>} />
      <FormFields form={formOf(form)}>{({ text }) => <label>{text}</label>}</FormFields>
      <button onClick={canvas.remove}>{canvas.chosen?.text}</button>
    </>
  );
};
`;

/** Run without a bundler, which takes another way through `exports`. By Bun: what breaks only in Node does not show here. */
const SERVER = `
import { drawSvg } from '@meguri-dev/core';
import { DiagramEditor, diagramFromText, DiagramView } from 'meguri/react';
import 'meguri/preact';
import 'meguri/hono';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';

const defaultDiagram = diagramFromText('flowchart LR\\n  a[Cart] --> b[Pay]');
if (!drawSvg(defaultDiagram).includes('Cart')) throw new Error('no drawing');
const html = renderToString(createElement(DiagramEditor, { label: 'Order', defaultDiagram }));
if (!html.includes('Order')) throw new Error('no editor');
const view = renderToString(createElement(DiagramView, { label: 'Order', diagram: defaultDiagram }));
if (!view.includes('>Cart<')) throw new Error('no view');
`;

const CATALOG = `import { defineConfig } from '@soroe/soroe';

export default defineConfig({
  title: 'Shop',
  renderer: 'vanilla',
  stories: ['src/**/*.stories.ts'],
  addons: ['@meguri-dev/soroe-addon'],
});
`;

/** The three as npm would hand them out, by their names. */
async function tarballs(app: string): Promise<Record<string, string>> {
  const folders = { core, meguri: editor, 'soroe-addon': addon };
  const packed = await Promise.all(
    Object.entries(folders).map(async ([folder, { name }]): Promise<[string, string]> => {
      const file = join(app, `${folder}.tgz`);
      await Bun.$`bun pm pack --quiet --filename ${file}`.cwd(join(ROOT, 'dist', folder)).quiet();
      return [name, `file:${file}`];
    }),
  );
  return Object.fromEntries(packed);
}

async function install(app: string, ours: Record<string, string>): Promise<void> {
  const { devDependencies: tested } = editor;
  const manifest = {
    name: 'empty',
    private: true,
    type: 'module',
    dependencies: {
      ...ours,
      '@soroe/soroe': addon.devDependencies['@soroe/soroe'],
      '@najimu/ui': tested['@najimu/ui'],
      hono: tested.hono,
      preact: tested.preact,
      react: tested.react,
      'react-dom': root.devDependencies['react-dom'],
      '@types/react': root.devDependencies['@types/react'],
    },
    // They ask for each other by version, which is not on npm yet
    overrides: ours,
  };
  await Bun.write(join(app, 'package.json'), JSON.stringify(manifest));
  await Bun.$`bun install`.cwd(app).quiet();
}

async function tryApps(app: string): Promise<void> {
  await Promise.all(FRAMEWORKS.map((name) => Bun.write(join(app, `plan/${name}.tsx`), plan(name))));
  const compilerOptions = {
    target: 'ESNext',
    lib: ['ESNext', 'DOM', 'DOM.Iterable'],
    module: 'preserve',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    strict: true,
    noEmit: true,
    types: [],
  };
  const config = { compilerOptions, include: ['plan'] };
  await Bun.write(join(app, 'tsconfig.json'), JSON.stringify(config));
  await Bun.$`bun check --no-script -p .`.cwd(app);
  await Promise.all(
    FRAMEWORKS.map(async (name) => {
      const { outputs } = await Bun.build({
        entrypoints: [join(app, `plan/${name}.tsx`)],
        target: 'browser',
      });
      if (!outputs.some(({ path }) => path.endsWith('.css'))) throw new Error(`no CSS: ${name}`);
    }),
  );
  await Bun.write(join(app, 'server.js'), SERVER);
  await Bun.$`bun server.js`.cwd(app);
}

const EXAMPLES = {
  react: example,
  workflow: flowExample,
} as const;
/** An app of `examples/`, with its own Vite. `--bun`, as the command of Vite would look for Node. */
async function tryExample(
  app: string,
  ours: Record<string, string>,
  name: keyof typeof EXAMPLES,
): Promise<void> {
  const at = join(app, 'examples', name);
  await cp(join(ROOT, 'examples', name), at, { recursive: true });
  const manifest = {
    ...EXAMPLES[name],
    dependencies: {
      ...EXAMPLES[name].dependencies,
      '@najimu/ui': editor.devDependencies['@najimu/ui'],
      meguri: ours['meguri'],
    },
    overrides: ours,
  };
  await Bun.write(join(at, 'package.json'), JSON.stringify(manifest));
  await Bun.$`bun install`.cwd(at).quiet();
  await Bun.$`bun run --bun build`.cwd(at).quiet();
}

async function tryCatalog(app: string): Promise<void> {
  await cp(join(ROOT, 'packages/soroe-addon/sample/src'), join(app, 'src'), { recursive: true });
  await Bun.write(join(app, 'soroe.config.ts'), CATALOG);
  await Bun.$`bunx --bun soroe build`.cwd(app);
  const index = await Bun.file(join(app, 'catalog-static/index.json')).text();
  if (!index.includes('shop-order-flow--docs')) throw new Error('no page for the flow');
  const scripts = await Array.fromAsync(
    new Bun.Glob('catalog-static/**/*.js').scan({ cwd: app, absolute: true }),
  );
  const codes = await Promise.all(scripts.map((script) => Bun.file(script).text()));
  if (!codes.some((code) => code.includes('x-plays')))
    throw new Error('no diagrams of play functions');
  const sheets = await Array.fromAsync(
    new Bun.Glob('catalog-static/**/*.css').scan({ cwd: app, absolute: true }),
  );
  const styles = await Promise.all(sheets.map((sheet) => Bun.file(sheet).text()));
  if (styles.some((text) => /najimu|meguri/u.test(text)))
    throw new Error('the styles of the editor are on the pages of the stories');
  if (!codes.some((code) => code.includes('.meguri-paper{')))
    throw new Error('the editor has no styles');
}

const app = await mkdtemp(join(tmpdir(), 'meguri-packed-'));
try {
  const ours = await tarballs(app);
  await install(app, ours);
  await tryApps(app);
  await tryCatalog(app);
  await Promise.all([tryExample(app, ours, 'react'), tryExample(app, ours, 'workflow')]);
  console.log('固めた 3 つは、空のプロジェクトで動きました');
} finally {
  await rm(app, { recursive: true, force: true });
}
