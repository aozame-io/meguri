/** Code that somebody wrote, in a real Chrome: that it works, and that it reaches nothing else. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { warmChrome } from '../../../tests/chrome';

const PAGE =
  '<!doctype html><script type="module">import { run } from "/page.js"; Object.assign(globalThis, { run });</script>';

describe('code that somebody wrote', () => {
  warmChrome();
  let view: Bun.WebView;
  let server: Bun.Server<undefined>;
  const asked: string[] = [];
  beforeAll(async () => {
    const entry = `${import.meta.dir}/../src/sandbox.ts`;
    const built = await Bun.build({ entrypoints: [entry], target: 'browser' });
    const script = await built.outputs[0]?.text();
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url);
        asked.push(pathname);
        if (pathname === '/page.js')
          return new Response(script, { headers: { 'content-type': 'text/javascript' } });
        return pathname === '/'
          ? new Response(PAGE, {
              headers: { 'content-type': 'text/html' },
            })
          : new Response('reached', { headers: { 'access-control-allow-origin': '*' } });
      },
    });
    const path = process.env['BUN_CHROME_PATH'];
    const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
    view = new Bun.WebView({
      backend:
        path === undefined || path === ''
          ? { type: 'chrome', url: false, argv }
          : { type: 'chrome', url: false, path, argv },
    });
    await view.navigate(server.url.href);
  }, 60_000);
  afterAll(async () => {
    view.close();
    await server.stop(true);
  });
  const ran = async (code: string, longest = 5000): Promise<unknown> => {
    const said = await view.evaluate(
      `run(${JSON.stringify(code)}, { name: 'up', input: [{ a: [1, 2] }, 'old'], longest: ${String(longest)} }).then(JSON.stringify)`,
    );
    return typeof said === 'string' ? JSON.parse(said) : said;
  };

  test('gives what it returns, or what it changed', async () => {
    expect(await ran('function up(db, old) { return { old, n: db.a.length }; }')).toEqual({
      value: { old: 'old', n: 2 },
    });
    expect(await ran('const up = (db) => { db.a.push(3); };')).toEqual({
      value: { a: [1, 2, 3] },
    });
  });

  test('says the line of a mistake', async () => {
    expect(await ran('function up(db) {\n  return db.b.length;\n}')).toMatchObject({ line: 2 });
    expect(await ran('function up(db) {\n  const = 1;\n}')).toMatchObject({ line: 2 });
    expect(await ran('const other = 1;')).toHaveProperty(
      'text',
      'ReferenceError: up is not defined',
    );
    expect(await ran('async function up(db) {}')).toHaveProperty('text', 'TypeError: async');
    expect(await ran('function up() { return () => 1; }')).toHaveProperty('text');
  });

  test('is stopped when it does not end', async () => {
    expect(await ran('function up() { for (;;); }', 500)).toEqual({ isTooLong: true });
    expect(await view.evaluate(`document.querySelectorAll('iframe').length`)).toBe(0);
  });

  test('reaches neither the network, nor what is kept, nor the page', async () => {
    const url = JSON.stringify(`${server.url.href}secret`);
    const tries = [
      `importScripts(${url})`,
      `(() => { const one = new XMLHttpRequest(); one.open('GET', ${url}, false); one.send(); return one.responseText; })()`,
      `indexedDB.open('meguri-sample-4-ja')`,
      `localStorage.length`,
      `document.title`,
      `parent.document`,
    ];
    const all = tries.map((one) => `() => ${one}`).join(', ');
    const said = await ran(`function up() {
      return [${all}].map((one) => { try { return String(one()); } catch { return 'refused'; } });
    }`);
    expect(said).toEqual({ value: tries.map(() => 'refused') });
    // These take their time, so they are looked for at the server
    await ran(
      `fetch(${url}); navigator.sendBeacon?.(${url}); try { new WebSocket(${url}.replace('http', 'ws')); } catch {}
       const end = Date.now() + 300; while (Date.now() < end); function up() {}`,
    );
    await Bun.sleep(300);
    expect(asked.filter((path) => path === '/secret')).toEqual([]);
  });
});
