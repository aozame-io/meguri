/** The drawings that are only in the app, as files in one archive. */
import { archiveOf, saveFile } from 'meguri/preact';

import { formOf, isToldFile } from './format';
import type { Shelf } from './shelf';

/** A name that every system takes for a file. */
const fileName = (name: string): string =>
  name
    // oxlint-disable-next-line no-control-regex -- they are what is taken out
    .replaceAll(/[\u0000-\u001F"*/:<>?\\|]+/gu, ' ')
    .trim()
    .slice(0, 80);

/** Those of the names that come before it have theirs already: `plan.megu`, `plan 2.megu`. */
function apart(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const count = (seen.get(name.toLowerCase()) ?? 0) + 1;
    seen.set(name.toLowerCase(), count);
    const dot = name.lastIndexOf('.');
    return count === 1 ? name : `${name.slice(0, dot)} (${String(count)})${name.slice(dot)}`;
  });
}

export async function saveAll(shelf: Shelf, untitled: string): Promise<void> {
  const entries = await shelf.list();
  const texts = await Promise.all(
    entries.map(async ({ id, name, place }) =>
      place === undefined ? { name, text: await shelf.read(id) } : { name, text: undefined },
    ),
  );
  const files = texts.flatMap(({ name: given = untitled, text }) => {
    if (text === undefined) return [];
    // The app has more of those than their file would
    const name = isToldFile(given) ? given.replace(/\.[a-z]+$/iu, '') : given;
    const isNamed = formOf(name) !== undefined;
    const end = isNamed ? '' : text.trimStart().startsWith('<') ? '.drawio' : '.megu';
    return { name: `${fileName(name)}${end}`, file: new Blob([text]) };
  });
  const names = apart(files.map(({ name }) => name));
  const archive = await archiveOf(
    files.map(({ file, name }, at) => ({ name: names[at] ?? name, file })),
  );
  const [day = ''] = new Date().toISOString().split('T');
  await saveFile(archive, `meguri-${day}.zip`);
}
