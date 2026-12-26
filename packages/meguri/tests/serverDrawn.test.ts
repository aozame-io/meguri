/** The editor as an app gets it from npm, on a server: its styles without a bundler, and its first HTML without a page. */
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { join } from 'node:path';

import { cells, fileOf, PAIR } from '../../core/tests/samples';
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
