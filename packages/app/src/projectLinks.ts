/** Says in the file of a design or a test that it comes from a requirement, or no longer does. */
import { itemsIn, linkedWords, saysSources, withSource, type Item } from '@meguri-dev/project';

import { allowed, changedElsewhere, readHandle, writeHandle } from './disk';
import type { FileHandle } from './platform';
import { changeTable, type NotWritten } from './projectTable';

/** `item` as it is shown: when its file says something else by now, nothing is written. */
export type Linking = { readonly item: Item; readonly isLinked: boolean };
const SOURCE = '元';
const MARK = '\uFEFF';

/** The one of a file that is meant, where it still says what is shown. */
function asShown(now: readonly Item[], item: Item): Item | undefined {
  const [one, ...others] = now.filter(({ id }) => id === item.id);
  return others.length === 0 && saysSources(one, item.from) ? one : undefined;
}

function linkRows(
  handle: FileHandle,
  id: string,
  links: readonly Linking[],
): Promise<NotWritten | undefined> {
  return changeTable(handle, (file, cellsOf) => {
    if (cellsOf(SOURCE) === undefined) return 'notWritten';
    const now = itemsIn(file);
    const rows = links.flatMap(({ item, isLinked }) => {
      const row = asShown(now, item)?.row;
      return row === undefined ? [] : [{ row, isLinked }];
    });
    if (rows.length < links.length) return 'changed';
    // It may stand in another column
    const isElsewhere = rows.some(({ row, isLinked }) => {
      const said = row.at(SOURCE);
      return withSource(said, id, isLinked) === said;
    });
    if (isElsewhere) return 'notWritten';
    const byPlace = new Map(rows.map(({ row, isLinked }) => [row.place, isLinked]));
    return ({ row, column, cell }) => {
      const isLinked = column === SOURCE ? byPlace.get(row) : undefined;
      return isLinked === undefined ? cell : withSource(cell, id, isLinked);
    };
  });
}

async function linkHeadings(
  handle: FileHandle,
  id: string,
  links: readonly Linking[],
): Promise<NotWritten | undefined> {
  if (!(await allowed(handle))) return 'refused';
  const { file, name, place } = await readHandle(handle);
  if (place === undefined) return 'refused';
  let whole: string;
  try {
    whole = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    // In other letters it would not come back as it was
    return 'notWritten';
  }
  const mark = whole.startsWith(MARK) ? MARK : '';
  const text = whole.slice(mark.length);
  const now = itemsIn({ path: name, text });
  const found = links.flatMap(({ item, isLinked }) => {
    const one = asShown(now, item);
    return one === undefined ? [] : [{ item: one, isLinked }];
  });
  if (found.length < links.length) return 'changed';
  // From the last one up, so that the lines of the others stay where they are
  const next = found
    .toSorted((a, b) => b.item.line - a.item.line)
    .reduce<string | undefined>(
      (said, { item, isLinked }) =>
        said === undefined ? undefined : linkedWords(said, item, id, isLinked),
      text,
    );
  if (next === undefined) return 'notWritten';
  if (await changedElsewhere(place)) return 'changed';
  await writeHandle(handle, mark + next);
  return undefined;
}

/** One file after the other, up to the first with which something is wrong. */
export function linkAll(
  id: string,
  links: readonly Linking[],
  fileOf: (path: string) => FileHandle | undefined,
): Promise<NotWritten | undefined> {
  const byFile = Map.groupBy(links, ({ item }) => item.path);
  return [...byFile].reduce<Promise<NotWritten | undefined>>(async (before, [path, those]) => {
    const problem = await before;
    if (problem !== undefined) return problem;
    const handle = fileOf(path);
    if (handle === undefined) return 'refused';
    return those.some(({ item }) => item.row !== undefined)
      ? linkRows(handle, id, those)
      : linkHeadings(handle, id, those);
  }, Promise.resolve(undefined));
}
