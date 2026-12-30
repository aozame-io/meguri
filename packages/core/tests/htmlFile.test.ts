/** The drawing as an HTML file, back from one, and the grid of a picture. */
import { describe, expect, test } from 'bun:test';

import { viewerCode } from '../../../scripts/viewerCode';
import { drawHtml } from '../src/draw/html';
import { drawSvg } from '../src/draw/svg';
import { readDiagram } from '../src/file/open';
import { readDrawio } from '../src/file/read';
import { VIEWER, VIEWER_HASH } from '../src/viewer/code';
import { BOX, cells, fileOf, vertex } from './samples';

const two = await readDrawio(
  fileOf(
    cells(vertex('a', 'One &lt;b&gt;&quot;', '', BOX)),
    cells(vertex('b', 'Two', 'ellipse;', BOX)),
  ).replace('name="Page 2"', 'name="&lt;script&gt; &amp; more"'),
);

describe('an HTML file', () => {
  test('has all pages with links to them, and only our script runs', () => {
    const html = drawHtml(two, { title: 'Plan </title><script>', lang: 'ja"><script>' });
    expect(html.match(/<section /gu)).toHaveLength(2);
    expect(html).toContain('href="#page-2">&lt;script&gt; &amp; more</a>');
    expect(html).toContain('Two');
    expect(html.match(/<script/giu)).toHaveLength(1);
    expect(html).toContain(`script-src '${VIEWER_HASH}'`);
    expect(html).toStartWith('<!doctype html>\n<html lang="jascript">');
  });
  test('one page needs no links', async () => {
    const html = drawHtml(await readDrawio(fileOf(cells(vertex('a', 'One', '', BOX)))));
    expect(html).not.toContain('<nav>');
    expect(html).not.toContain('<h2>');
    expect(html).toContain('<title>Page 1</title>');
  });
  test('can be opened again, with every page', async () => {
    const again = await readDiagram(drawHtml(two));
    expect(again.pages.map(({ name }) => name)).toEqual(two.pages.map(({ name }) => name));
    expect(drawSvg(again, { page: 1 })).toBe(drawSvg(two, { page: 1 }));
    await expect(readDiagram(drawHtml(two, { embed: false }))).rejects.toThrow('without a drawing');
  });
  test('goes by the theme of the reader, or by the one that is asked for', () => {
    // The page around the drawings goes by `color-scheme`, so only the drawings are looked at
    const drawn = (html: string): string => /<main>.*<\/main>/su.exec(html)?.[0] ?? '';
    expect(drawn(drawHtml(two))).toContain('light-dark(');
    expect(drawn(drawHtml(two, { theme: 'light' }))).not.toContain('light-dark(');
    expect(drawHtml(two, { theme: 'dark' })).toContain('content="dark"');
  });
  test('of diagrams.net are read too', async () => {
    const attribute = (text: string): string =>
      text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    const page = (told: string): string =>
      `<!--[if IE]><meta http-equiv="X-UA-Compatible"><![endif]-->\n<!DOCTYPE html>\n<html><body><div class="mxgraph" style="max-width:100%;" data-mxgraph="${attribute(told)}"></div><script src="https://example.com/viewer.js"></script></body></html>`;
    const xml = fileOf(cells(vertex('a', 'Tea &amp; "more"'.replaceAll('"', '&quot;'), '', BOX)));
    const { pages, format } = await readDiagram(
      page(JSON.stringify({ highlight: '#0000ff', xml })),
    );
    expect(format).toBe('drawio');
    expect(drawSvg({ pages, kept: undefined })).toContain('Tea &amp; ');
    const others = [page('{"xml":3}'), page('no JSON'), '<html><p>Hello</p></html>', '<div>'];
    await Promise.all(
      others.map((other) => expect(readDiagram(other)).rejects.toThrow('without a drawing')),
    );
  });
});

test('the script is the one that main.ts makes: `mise run build:viewer`', async () => {
  expect(await viewerCode()).toContain(VIEWER_HASH);
  expect(VIEWER_HASH).toBe(
    `sha256-${new Bun.CryptoHasher('sha256').update(VIEWER).digest('base64')}`,
  );
});

test('a picture with the grid has its lines behind the shapes, as far apart as on the page', () => {
  const [first] = two.pages;
  if (first === undefined) throw new Error('no page');
  const sized = { ...two, pages: [{ ...first, gridSize: 25 }] };
  const svg = drawSvg(sized, { grid: true });
  expect(svg).toContain('<pattern id="meguri-grid-25" patternUnits="userSpaceOnUse"');
  expect(svg.indexOf('url(#meguri-grid-25)')).toBeLessThan(svg.indexOf('One'));
  expect(drawSvg(sized)).not.toContain('pattern');
  expect(drawSvg(sized, { grid: true, theme: 'dark' })).toContain('#3d3d3d');
});
