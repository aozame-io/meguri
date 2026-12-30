/** The built catalog in a page of its own, for what axe does not see in the stories (a11y*.test.ts). */
import { afterAll, beforeAll } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { warmChrome } from '../../../tests/chrome';
import { buildCatalog } from '../build';

type Result = { status: string; error?: string };

/** Which stories a file takes: this one, from 0, of so many parts. */
export type Part = readonly [part: number, of: number];

export type CatalogPage = {
  view: () => Bun.WebView;
  /** Draws each story, runs its play function and axe, then `look`. Returns what is wrong, by story. */
  onEach: (theme: 'Light' | 'Dark', look: () => Promise<string[]>) => Promise<string[]>;
};

/**
 * Builds the catalog and opens it before the tests of a file. With `[1, 3]` it takes every third story, from the second
 * on: what looks at each story for long is several files, which run at the same time.
 */
export function catalogPage([part, of]: Part = [0, 1]): CatalogPage {
  let dir: string;
  let view: Bun.WebView;
  let server: Bun.Server<undefined>;
  let stories: string[];

  warmChrome();
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'meguri-catalog-'));
    await buildCatalog(dir);
    const index = (await Bun.file(join(dir, 'index.json')).json()) as {
      entries: Record<string, { id: string; type: string; tags?: string[] }>;
    };
    stories = Object.values(index.entries)
      .filter(({ type, tags }) => type === 'story' && tags?.includes('test') !== false)
      .map(({ id }) => id)
      .filter((_, i) => i % of === part);
    server = Bun.serve({
      port: 0,
      fetch: (request) => new Response(Bun.file(join(dir, new URL(request.url).pathname))),
    });
    const path = process.env['BUN_CHROME_PATH'];
    const argv = process.getuid?.() === 0 ? ['--no-sandbox'] : [];
    view = new Bun.WebView({
      backend:
        path === undefined || path === ''
          ? { type: 'chrome', url: false, argv }
          : { type: 'chrome', url: false, path, argv },
      width: 1024,
      height: 768,
    });
    await view.navigate(`${server.url.href}iframe.html`);
    await view.evaluate(`new Promise((done, fail) => {
      const end = Date.now() + 30_000;
      const look = () => {
        if (typeof globalThis.__SOROE__?.test === 'function') done();
        else if (Date.now() > end) fail(new Error('the catalog did not start'));
        else setTimeout(look, 50);
      };
      look();
    })`);
    // Else the page has no focus events once the Tab key has left it for the browser's own buttons
    await view.cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  }, 60_000);
  afterAll(async () => {
    view.close();
    await server.stop(true);
    await rm(dir, { recursive: true, force: true });
  });

  return {
    view: () => view,
    async onEach(theme, look) {
      if (stories.length === 0) return ['the catalog has no stories'];
      const wrong: string[] = [];
      // oxlint-disable-next-line no-restricted-syntax -- 1 つのページで順に描く
      for (const id of stories) {
        // oxlint-disable-next-line no-await-in-loop -- 同上
        const { status, error, ...rest } = await view.evaluate<Result>(
          `globalThis.__SOROE__.test(${JSON.stringify(id)}, ${JSON.stringify({ theme })})`,
        );
        if (status !== 'passed') wrong.push(`${id}: ${error ?? JSON.stringify(rest)}`);
        // oxlint-disable-next-line no-await-in-loop -- 同上
        const found = await look();
        wrong.push(...found.map((text) => `${id}: ${text}`));
      }
      return wrong;
    },
  };
}
