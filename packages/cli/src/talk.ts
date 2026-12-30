/** Makes the slides of a text in Markdown, with the diagrams and pictures of other files that it names. */
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';

import { MOST, type Diagram } from '@meguri-dev/core';
import { broughtId, pageNamed, readDeck, withDeck, type Found } from '@meguri-dev/core/later';

import { isThere, opened, textOf, ToldError } from './files';

const PICTURES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

async function pictureIn(name: string, type: string): Promise<Found> {
  const { size } = await stat(name);
  if (size > MOST.text) throw new ToldError(`${name} is too large for a slide`);
  const bytes = await readFile(name);
  const image =
    type === 'image/svg+xml'
      ? `data:${type},${encodeURIComponent(bytes.toString())}`
      : `data:${type};base64,${bytes.toString('base64')}`;
  return { image };
}
/** A page of another drawing, by its id or its name; the first one where none is named. */
async function pageOf(name: string, path: string, wanted: string | undefined): Promise<Found> {
  const { pages } = await opened(name);
  const page = wanted === undefined ? pages[0] : pageNamed(pages, wanted);
  if (page === undefined)
    throw new ToldError(
      `${name} has no page “${wanted ?? ''}”. There are ${pages.map((one) => one.name).join(', ')}`,
    );
  // Two files may both have a page of this id, and a file such as Mermaid has none that stays
  return { page: { ...page, id: broughtId(path, pages.indexOf(page)) } };
}

const found =
  (home: string) =>
  async (address: string): Promise<Found | undefined> => {
    if (address.startsWith('data:image/')) return { image: address };
    if (/^(?:https?:)?\/\//u.test(address))
      throw new ToldError(`${address}: save the picture beside the text, and name that file`);
    const [path = '', wanted] = address.split('#').map((part) => decodeURIComponent(part));
    const name = join(home, path);
    if (path === '' || !(await isThere(name))) return undefined;
    const type = PICTURES[extname(path).toLowerCase()];
    return type === undefined ? pageOf(name, path, wanted) : pictureIn(name, type);
  };

/** The slides of the text. Those that are in `out` already follow it, and all else in there stays. */
export async function talkIn(name: string, out: string): Promise<Diagram> {
  const text = await textOf(name);
  const before = (await isThere(out)) ? await opened(out) : undefined;
  const deck = await readDeck(text, { into: before, find: found(dirname(name)) });
  return before === undefined ? deck : withDeck(before, deck);
}
