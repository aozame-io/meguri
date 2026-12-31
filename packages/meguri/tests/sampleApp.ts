/**
 * An app that uses the packed editor as one from npm: a small page for each framework, bundled for a browser and
 * served. For browser.test.ts and pack.test.ts.
 */
import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { packCore } from '../../core/pack';
import { packDiagram } from '../pack';
import { FRAMEWORKS, type Framework } from '../shared';

export { FRAMEWORKS } from '../shared';
export type SampleApp = {
  /** The folder with `node_modules` in it. */
  dir: string;
  /** With a `/` at its end. */
  url: string;
  stop: () => Promise<void>;
};

const MOUNT: Record<Framework, string> = {
  react: `import { createRoot } from 'react-dom/client';
    const mount = (node, root) => createRoot(root).render(node);`,
  preact: `import { render } from 'preact';
    const mount = (node, root) => render(node, root);`,
};

const HOOKS: Record<Framework, string> = {
  react: 'react',
  preact: 'preact/hooks',
};

/**
 * The page of one framework: an editor on the file, which tells `window` what it is now. With `?held` the app keeps
 * the drawing itself, and `window.away()` takes the editor off the page. With `?again` the app draws itself twice
 * before the first frame. With `?form` there is a `DiagramCanvas` for a form, between buttons of the app and without a `UiProvider`. With `?fill` there are the fields of a form to fill in. With `?pressed` there is no editor but a `DiagramView`, whose steps say how often they were pressed.
 */
async function bundle(app: string, framework: Framework): Promise<void> {
  const entry = join(app, `${framework}.tsx`);
  await Bun.write(
    entry,
    `/** @jsxRuntime automatic */
/** @jsxImportSource ${framework} */
import { DiagramCanvas, DiagramEditor, diagramFromForm, diagramFromWorkflow, DiagramView, FormFields, formOf, readDrawio, StepButton, useCanvas, writeDrawio } from 'meguri/${framework}';
import { useState } from '${HOOKS[framework]}';
import { UiProvider } from '@najimu/ui/${framework}';
${MOUNT[framework]}
const text = await (await fetch('/sample.drawio')).text();
const first = text === '' ? undefined : await readDrawio(text);
window.edits = 0;
window.file = first && writeDrawio(first);
const tell = (diagram) => { window.edits += 1; window.file = writeDrawio(diagram); };
function Held() {
  const [diagram, setDiagram] = useState(first);
  const [on, setOn] = useState(true);
  window.away = () => setOn(false);
  window.reset = () => setDiagram(first);
  if (!on) return <p id="gone">gone</p>;
  return <DiagramEditor label="A sample" diagram={diagram} onChange={(next) => { tell(next); setDiagram(next); }} />;
}
function Again() {
  const [times, setTimes] = useState(0);
  window.again = () => setTimes(1);
  return <div data-times={times}><DiagramEditor label="A sample" defaultDiagram={first} onChange={tell} /></div>;
}
const flow = diagramFromWorkflow(
  { steps: [{ id: 'one', kind: 'step', text: 'One' }, { id: 'two', kind: 'step', text: 'Two' }], lines: [{ from: 'one', to: 'two' }] },
  { steps: [{ name: 'step', title: 'Step' }] },
);
function Pressed() {
  const [states, setStates] = useState({});
  const press = ({ id }) => { window.edits += 1; setStates({ ...states, [id]: { says: 'pressed ' + window.edits } }); };
  return <DiagramView label="A flow" diagram={flow} states={states} onPress={press} />;
}
const asked = formOf(diagramFromForm(
  [{ id: 'one', kind: 'text', span: 3 }, { id: 'two', kind: 'text' }, { id: 'three', kind: 'text' }],
  { steps: [{ name: 'text', title: 'Text' }], columns: 3 },
));
function Fill() {
  const [width, setWidth] = useState(300);
  window.wide = setWidth;
  return <div style={{ width: width + 'px' }}><FormFields form={asked}>{({ id }) => <input name={id} style={{ width: '100%', boxSizing: 'border-box' }} />}</FormFields></div>;
}
const fields = [{ name: 'text', title: 'Text', size: { width: 200, height: 60 }, data: { hint: 'none' } }];
const rules = { steps: fields, joins: () => false };
const blank = diagramFromForm([{ id: 'one', kind: 'text', text: 'One' }], { steps: fields });
function Form() {
  const canvas = useCanvas();
  const { chosen } = canvas;
  window.fields = () => JSON.stringify(formOf(canvas.diagram() ?? blank).fields.map(({ text, data }) => text + ':' + data.hint));
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '150px 600px 200px', height: '500px' }}>
      <div><StepButton canvas={canvas} kind="text">New text</StepButton><button id="undo" disabled={!canvas.canUndo} onClick={canvas.undo}>Undo</button></div>
      <DiagramCanvas label="A form" canvas={canvas} defaultDiagram={blank} workflow={rules} onChange={() => { window.edits += 1; }}
        content={({ text, data }) => <p data-own="" style={{ margin: 0, height: data.hint === 'new' ? '40px' : '20px' }}>{text} ({data.hint})</p>} />
      <div>{chosen === undefined ? 'none' : <button id="hint" onClick={() => canvas.change({ text: 'Two', data: { hint: 'new' } })}>{chosen.text}</button>}</div>
    </div>
  );
}
mount(
  location.search === '?form' ? <Form /> : location.search === '?fill' ? <Fill /> : <UiProvider>
    {location.search === '?pressed' ? <Pressed /> : location.search === '?held' ? <Held /> : location.search === '?again' ? <Again /> : <DiagramEditor label="A sample" defaultDiagram={first} onChange={tell} />}
  </UiProvider>,
  document.getElementById('root'),
);
window.again?.();`,
  );
  const built = await Bun.build({
    entrypoints: [entry],
    outdir: join(app, 'dist', framework),
    target: 'browser',
    conditions: ['browser'],
    splitting: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  if (!built.success) throw new Error(`no page for ${framework}`);
  // What is loaded later has a file of its own beside the one for the whole page
  const css = built.outputs.find(({ path }) => path.endsWith(`/${framework}.css`));
  await Bun.write(
    join(app, `${framework}.html`),
    `<!doctype html><html lang="en"><meta charset="utf-8">
<link rel="stylesheet" href="/dist/${framework}/${css === undefined ? '' : css.path.split('/').at(-1)}">
<style>body { margin: 0 }</style>
<body><div id="root"></div><script type="module" src="/dist/${framework}/${framework}.js"></script>`,
  );
}

/** Builds the app and serves it with this drawing. */
export async function sampleApp(file: string): Promise<SampleApp> {
  const app = await mkdtemp(join(tmpdir(), 'meguri-'));
  const installed = (name: string): string =>
    dirname(Bun.resolveSync(`${name}/package.json`, import.meta.dir));
  await mkdir(join(app, 'node_modules'), { recursive: true });
  await Promise.all([
    packCore(join(app, 'node_modules/@meguri-dev/core')),
    packDiagram(join(app, 'node_modules/meguri')),
    // Copied, not linked: what it imports has to be found from the app
    ...['@najimu/ui', '@najimu/core', '@najimu/theme'].map((name) =>
      cp(installed(name), join(app, 'node_modules', name), { recursive: true }),
    ),
  ]);
  await Promise.all(
    ['react', 'react-dom', 'scheduler', 'preact', 'marked', 'valibot'].map((name) =>
      symlink(installed(name), join(app, 'node_modules', name)),
    ),
  );
  await Bun.write(join(app, 'sample.drawio'), file);
  await Promise.all(FRAMEWORKS.map((framework) => bundle(app, framework)));
  const server = Bun.serve({
    port: 0,
    fetch: ({ url }) => new Response(Bun.file(join(app, new URL(url).pathname))),
  });
  return {
    dir: app,
    url: server.url.href,
    async stop() {
      await server.stop(true);
      await rm(app, { recursive: true, force: true });
    },
  };
}

/** What is in a kind of shapes is only made when that is opened. */
export const OPEN_KINDS = `document.querySelectorAll('aside[aria-label="Shapes"] details').forEach((kind) => { kind.open = true; })`;
