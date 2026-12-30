/** What the catalog says of itself is there in Japanese and Chinese, with nothing missing or left over. */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { buildCatalog, propsIn } from '../build';
import { NAMES, TITLES } from '../texts/labels';
import { DESCRIPTIONS, translate } from '../texts/translate';

let dir: string;
let entries: { id: string; title: string; name: string }[];
let described: string[];
let props: string[];

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'meguri-texts-'));
  await buildCatalog(dir);
  const read = <T>(path: string): Promise<T> => Bun.file(join(dir, path)).json() as Promise<T>;
  const index = await read<{ entries: Record<string, (typeof entries)[number]> }>('index.json');
  entries = Object.values(index.entries);
  type Described = { id: string; description?: string };
  // The editor's own is in the docgen, those of its stories in the story docs
  const pages = [...new Set(entries.map(({ id }) => id.split('--')[0] ?? id))];
  const docs = await Promise.all(
    pages.map((page) =>
      read<{ components: Record<string, { stories: Record<string, Described> }> }>(
        `services/core/story-docs/${page}.json`,
      ),
    ),
  );
  const stories = docs
    .flatMap(({ components }) => Object.values(components))
    .flatMap((component) => Object.values(component.stories));
  described = [
    ...pages,
    ...stories.flatMap(({ id, description = '' }) => (description === '' ? [] : [id])),
  ];
  const all = await propsIn(dir);
  props = all.map(([, { description }]) => description);
}, 60_000);
afterAll(() => rm(dir, { recursive: true, force: true }));

describe.each(['ja', 'zh'])('%s', (language) => {
  test('titles and names of stories', () => {
    const parts = new Set(entries.flatMap(({ title }) => title.split('/')));
    // Those are names in the code: of the editor, and of each of its parts
    parts.delete('DiagramEditor');
    entries
      .filter(({ title }) => title.startsWith('Parts/'))
      .forEach(({ title }) => {
        parts.delete(title.split('/').at(-1) ?? '');
      });
    expect(Object.keys(TITLES[language] ?? {}).toSorted()).toEqual([...parts].toSorted());
    const names = new Set(entries.map(({ name }) => name));
    expect(Object.keys(NAMES[language] ?? {}).toSorted()).toEqual([...names].toSorted());
  });

  test('descriptions of the editor and its stories', () => {
    expect(described.length).toBeGreaterThan(10);
    expect(Object.keys(DESCRIPTIONS[language] ?? {}).toSorted()).toEqual(described.toSorted());
    expect(Object.values(DESCRIPTIONS[language] ?? {})).not.toContain('');
  });

  test('descriptions of props', () => {
    const say = (text: string): string | undefined =>
      translate({ kind: 'arg', id: '', text }, { globals: { locale: language } });
    const missing = props.filter((text) => text !== '' && say(text) === undefined);
    expect(props.length).toBeGreaterThan(10);
    expect(missing).toEqual([]);
  });
});
