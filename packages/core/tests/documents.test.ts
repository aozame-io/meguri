/** Documents that are made of a drawing, and made anew when it changes. */
import { describe, expect, test } from 'bun:test';

import { sure, ThingId } from '../src/brands';
import {
  documentFrom,
  documentKindsOf,
  documentParts,
  type DocumentOptions,
} from '../src/documents/document';
import { printOf } from '../src/documents/marks';
import { documentHead, wayBetween } from '../src/documents/ways';
import { readDiagram } from '../src/file/open';
import type { Diagram, Thing } from '../src/model';
import { diagramFromText } from '../src/written/fromText';

const SHOP = {
  type: 'meguri',
  version: 1,
  pages: [
    {
      id: 'system',
      name: 'System',
      comments: [
        {
          id: 'c1',
          by: 'Ada',
          at: '2026-12-29T23:30:00.000Z',
          text: 'How do orders get there?',
          on: 'queue',
          place: [1, 0],
          replies: [
            {
              id: 'c2',
              by: 'Ben',
              at: '2026-12-29T23:40:00.000Z',
              text: 'A queue. Orders come in *bursts*.',
              as: 'decision',
            },
            {
              id: 'c3',
              by: 'Cy',
              at: '2026-12-30T01:00:00.000Z',
              text: 'One more thing to watch.',
              as: 'objection',
            },
          ],
        },
        {
          id: 'c4',
          by: 'Cy',
          at: '2026-12-30T01:00:00.000Z',
          text: 'What when it is full?',
          on: 'queue',
          place: [1, 0],
          replies: [],
        },
      ],
      things: [
        { id: 'api', text: 'Order {API}' },
        { id: 'queue', text: 'Queue' },
        { from: 'api', to: 'queue', text: 'puts | in' },
      ],
    },
    {
      id: 'app',
      name: 'App',
      things: [
        { id: 'list', container: true, name: 'List', box: [0, 0, 220, 320] },
        { id: 'buy', parent: 'list', text: 'Buy', box: [20, 250, 180, 40] },
        { id: 'done', container: true, name: 'Done', box: [400, 0, 220, 320] },
        { from: 'buy', to: 'done' },
        { from: 'done', to: 'list', trigger: { on: 'wait', time: 5000 } },
      ],
    },
  ],
};
const shop = await readDiagram(JSON.stringify(SHOP));
const make = (diagram: Diagram, options: Partial<DocumentOptions> = {}) =>
  documentFrom(diagram, { name: 'Shop', file: 'docs/design.md', ...options });
const renamed = (diagram: Diagram, id: string, text: string): Diagram => ({
  ...diagram,
  pages: diagram.pages.map((page) => ({
    ...page,
    things: page.things.map((thing): Thing =>
      thing.id === sure(ThingId, id) ? { ...thing, text: [{ text }] } : thing,
    ),
  })),
});

describe('a new one', () => {
  test('a design has the pictures, what leads where, and what was decided', () => {
    const { text, pictures } = make(shop);
    expect(text).toContain('# Shop: design');
    expect(text).toContain('![System](design-pictures/system.svg)');
    expect(text).toContain(String.raw`| Order \{API\} | Queue | puts \| in |`);
    expect(text).toContain('| 1 | List | Done | Done |');
    expect(text).toContain(
      String.raw`- “Queue” (System): A queue. Orders come in \*bursts\*. (2026-12-29, Ben)`,
    );
    expect(text).toContain('“Queue” (System): What when it is full? (Cy)');
    expect(pictures).toEqual([
      { page: 0, file: 'design-pictures/system.svg' },
      { page: 1, file: 'design-pictures/app.svg' },
    ]);
  });
  test('the decisions have their reasons and objections, and days as where the language is spoken', () => {
    const { text, pictures } = make(shop, { kind: 'decisions', language: 'ja' });
    expect(text).toContain('## A queue\n');
    expect(text).toContain('- 日付: 2026-12-30');
    expect(text).toContain('### 反対意見\n\n- Cy: One more thing to watch.');
    expect(pictures).toEqual([]);
  });
  test('the screens say what leads on, and no comment of HTML is in MDX', () => {
    const { text } = make(shop, { kind: 'screens', file: 'screens.mdx' });
    expect(text).toContain('| Buy | Press |  | Done |');
    expect(text).toContain('| The whole screen | After 5 s |  | List |');
    expect(text).not.toContain('<!--');
    expect(text).not.toContain('## System');
  });
  test('the tables of a database stand in a design', () => {
    const drawn = diagramFromText(
      'CREATE TABLE users (id int PRIMARY KEY);\nCREATE TABLE logs (user_id int REFERENCES users (id));',
    );
    const { text } = make(drawn);
    expect(text).toContain('### logs');
    expect(text).toContain('| user_id | int | FK |  |  | users.id |  |');
    expect(documentKindsOf(drawn)).toEqual(['design']);
  });
  test('an id cannot end a mark', async () => {
    const odd = structuredClone(SHOP);
    const [page] = odd.pages;
    if (page !== undefined) page.id = '--> */} x';
    const { text } = make(await readDiagram(JSON.stringify(odd)));
    expect(make(shop, { before: text }).text).toContain('meguri:page system');
    expect(text).toContain('meguri:page --%3E%20%2A%2F%7D%20x ');
  });
});

describe('made anew', () => {
  const NOTE = 'My own words, with  two spaces.';
  const first = make(shop).text;
  const noted = first.replace(/<!-- ✎ What to know[^\n]*/u, NOTE);

  test('nothing changes with the same drawing', () => {
    expect(make(shop, { before: noted })).toMatchObject({ text: noted, kept: [], gone: [] });
  });
  test('the drawing goes in, and what a person wrote stays', () => {
    const { text, kept } = make(renamed(shop, 'queue', 'Topic'), { before: noted });
    expect(text).toContain(String.raw`| Order \{API\} | Topic |`);
    expect(text).toContain(`<!-- /meguri -->\n\n${NOTE}\n\n<!--`);
    expect(kept).toEqual([]);
  });
  test('a table that a formatter set out is still ours', () => {
    const wide = noted
      .replace('| --- | --- | --- |', '| ------------ | :-- | --------- |'.replace(':--', '---'))
      .replaceAll('| Queue |', '| Queue        |');
    expect(make(renamed(shop, 'queue', 'Topic'), { before: wide }).kept).toEqual([]);
  });
  test('what somebody changed inside stays, and is told', () => {
    const own = noted.replace('| Queue | puts', '| The queue of Ben | puts');
    expect(make(shop, { before: own })).toMatchObject({
      text: own,
      kept: ['links system'],
    });
    const { text, kept } = make(renamed(shop, 'queue', 'Topic'), { before: own });
    expect(text).toContain('The queue of Ben');
    expect(kept).toEqual(['links system']);
  });
  test('a page that is gone takes its part along, but not what was written about it', () => {
    const less = { ...shop, pages: shop.pages.slice(1) };
    const { text, gone } = make(less, { before: noted });
    expect(gone).toContain('System');
    expect(text).toContain('## System\n\n> This is not in the drawing any more.');
    expect(text).toContain(NOTE);
    expect(make(less, { before: text }).text).toBe(text);
    const back = make(shop, { before: text }).text;
    expect(back).toContain('![System](design-pictures/system.svg)');
    const more = make({ ...shop, pages: shop.pages.slice(0, 1) }, { before: noted });
    expect(more.text).not.toContain('## App');
  });
  test('a new page comes where it belongs, and one that somebody took out does not', () => {
    const one = make({ ...shop, pages: shop.pages.slice(1) }).text;
    const { text } = make(shop, { before: one });
    expect(text.indexOf('## System')).toBeGreaterThan(0);
    expect(text.indexOf('## System')).toBeLessThan(text.indexOf('## App'));
    const without = noted.replace(/<!-- meguri:page app[\s\S]*?<!-- \/meguri -->\n\n/u, '');
    expect(make(shop, { before: without }).text).toBe(without);
  });
  test('a mark without its end is left alone', () => {
    const open = noted.replace('<!-- /meguri -->\n\n<!-- meguri:links', '<!-- meguri:links');
    const { text, kept } = make(renamed(shop, 'queue', 'Topic'), { before: open });
    expect(kept).toContain('System');
    expect(text).toContain('Topic');
    expect(text.match(/## System/gu)).toHaveLength(1);
  });
  test('the ends of lines stay', () => {
    const before = noted.replaceAll('\n', '\r\n');
    const { text } = make(renamed(shop, 'queue', 'Topic'), { before });
    expect(text).toContain('Topic');
    expect(text.replaceAll('\r\n', '')).not.toContain('\n');
  });
});

describe('a text of somebody', () => {
  test('its empty marks are filled, and nothing else comes in', () => {
    const before = '# Mine\n\n<!-- meguri:links system -->\n<!-- /meguri -->\n\nThe end\n';
    const { text, pictures } = make(shop, { before });
    expect(text).toStartWith('# Mine\n\n<!-- meguri:links system ');
    expect(text).toContain('| From | To | What |');
    expect(text).toEndWith('<!-- /meguri -->\n\nThe end\n');
    expect(text).not.toContain('## System');
    expect(pictures).toEqual([]);
  });
  test('marks in a block of code are only shown', () => {
    const before = '```md\n<!-- meguri:links system -->\n<!-- /meguri -->\n```\n';
    expect(make(shop, { before }).text).toBe(before);
  });
  test('each part is listed', () => {
    const ids = new Set(documentParts(shop).map(({ id }) => id));
    expect(['page system', 'screen list', 'decision c1'].filter((id) => !ids.has(id))).toEqual([]);
  });
});

describe('the way to the drawing', () => {
  test('goes from one file to the other', () => {
    expect(wayBetween('design.md', 'shop.megu')).toBe('shop.megu');
    expect(wayBetween('docs/design.md', 'shop.megu')).toBe('../shop.megu');
    expect(wayBetween('docs/design.md', 'docs/a/shop.megu')).toBe('a/shop.megu');
    expect(wayBetween('docs/design.md', 'docs')).toBe('../docs');
    expect(wayBetween('ガ.md'.normalize('NFD'), 'ガ.megu'.normalize('NFD'))).toBe('ガ.megu');
  });
  test.each(['design.md', 'design.mdx'])(
    'stands in the head, whatever it is called: %s',
    (file) => {
      const drawing = '../お店 --> 100%/a*/b---.megu';
      const { text } = make(shop, { file, drawing });
      expect(documentHead(text)).toMatchObject({ kind: 'design', language: 'en', drawing });
      expect(make(shop, { file, before: text }).text).toBe(text);
      const moved = make(shop, { file, before: text, drawing: 'shop.megu' }).text;
      expect(documentHead(moved)?.drawing).toBe('shop.megu');
    },
  );
});

test('the number is that of the words, and not of the spaces', () => {
  expect(printOf('| a  | --- |\n')).toBe(printOf('| a | - |'));
  expect(printOf('a')).not.toBe(printOf('b'));
});
