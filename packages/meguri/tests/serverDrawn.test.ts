/** The editor as an app gets it from npm, on a server: its styles without a bundler, and its first HTML without a page. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';

import { cells, fileOf, PAIR } from '../../core/tests/samples';
import { LANGUAGES } from '../src/languages';
import { sampleApp, type SampleApp } from './sampleApp';

let app: SampleApp;
beforeAll(async () => {
  app = await sampleApp(fileOf(cells(PAIR)));
}, 180_000);
afterAll(() => app.stop());

test('hono/jsx on a server without a bundler writes the styles where the app asks for them', async () => {
  const script = `
    import { jsx } from 'hono/jsx';
    import { DiagramStyles } from 'meguri/hono';
    console.log(String(jsx(DiagramStyles, { nonce: 'abc' })));`;
  await Bun.write(join(app.dir, 'styles.ts'), script);
  const run = Bun.spawn([process.execPath, 'styles.ts'], { cwd: app.dir, stdout: 'pipe' });
  const out = await new Response(run.stdout).text();
  expect(out).toStartWith('<style nonce="abc">');
  expect(out).toContain('--najimu-accent');
});

test('the package is drawn on a server without a page, and the rest of it runs there', async () => {
  const script = `
    import { renderToString } from 'react-dom/server';
    import { createElement } from 'react';
    import { DiagramEditor, drawSvg, readDrawio, writeDrawio } from 'meguri/react';
    const drawing = await readDrawio(await Bun.file('sample.drawio').text());
    console.log(renderToString(createElement(DiagramEditor, { label: 'On a server', defaultDiagram: drawing })).includes('On a server'));
    console.log(drawSvg(drawing).startsWith('<svg'), writeDrawio(drawing).startsWith('<mxfile'));`;
  await Bun.write(join(app.dir, 'server.ts'), script);
  const run = Bun.spawn([process.execPath, 'server.ts'], {
    cwd: app.dir,
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [out, err] = await Promise.all([
    new Response(run.stdout).text(),
    new Response(run.stderr).text(),
  ]);
  expect(err).toBe('');
  expect(out).toBe('true\ntrue true\n');
});

/** The scripts of an app that shows the editor. */
async function bundled(conditions: string[]): Promise<string[]> {
  const entry = join(app.dir, 'shows.ts');
  const code = "import { DiagramEditor } from 'meguri/preact';\nconsole.log(DiagramEditor);";
  await Bun.write(entry, code);
  const { outputs } = await Bun.build({
    entrypoints: [entry],
    target: 'browser',
    conditions,
    splitting: true,
  });
  const scripts = outputs.filter(({ path }) => path.endsWith('.js'));
  return Promise.all(scripts.map((script) => script.text()));
}

test('an app gets the words in all languages, or with the condition a file for each', async () => {
  const leads = Object.values(LANGUAGES).map((words) => words.leads);
  /** How many languages each of the scripts with words has. */
  const languagesIn = (codes: readonly string[]): number[] =>
    codes.map((code) => leads.filter((text) => code.includes(text)).length).filter(Boolean);
  expect(languagesIn(await bundled([]))).toEqual([3]);
  const own = await bundled(['meguri-one-language']);
  expect(languagesIn(own)).toEqual([1, 1, 1]);
  // Names that were those of the package before the app was bundled lead nowhere
  expect(own.filter((code) => /["']\.\/words(?:En|Ja|Zh)/u.test(code))).toEqual([]);
});
