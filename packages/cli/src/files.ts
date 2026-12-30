/** Reads and writes the files that the tool is given. */
import { execFile } from 'node:child_process';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { promisify } from 'node:util';

import { hasDrawing, LinkError, readLink } from '@meguri-dev/app/link';
import {
  changesFrom,
  checkFile,
  DIAGRAM_FILES,
  followsText,
  isTold,
  jsonIn,
  MOST,
  readDiagram,
  withoutMark,
  withTold,
  wordsIn,
  writeDiagram,
  writeTold,
  type Change,
  type Checked,
  type Diagram,
  type DiagramFormat,
} from '@meguri-dev/core';

import { withIcons } from './icons';

/** Something that whoever calls the tool can put right. It is told without the place in our code. */
export class ToldError extends Error {
  override name = 'ToldError';
}

/** One after the other, so that what they say does not mix. */
export const inTurn = (
  names: readonly string[],
  work: (name: string) => Promise<unknown>,
): Promise<unknown> =>
  names.reduce<Promise<unknown>>(async (before, name) => {
    await before;
    return work(name);
  }, Promise.resolve());

/** Writes a file, and the folder for it. */
export async function put(name: string, what: string | Uint8Array): Promise<void> {
  try {
    await mkdir(dirname(name), { recursive: true });
    await writeFile(name, what);
  } catch (error) {
    throw new ToldError(`${name} cannot be written`, { cause: error });
  }
}

const formOf = (name: string): DiagramFormat | undefined => {
  const ends = Object.entries(DIAGRAM_FILES).map(([form, { extension }]) => ({ form, extension }));
  const plain = name.toLowerCase().replace(/\.mdx$/u, '.md');
  const found = ends.find(({ extension }) => plain.endsWith(extension));
  return (['json', 'drawio', 'flow', 'md'] as const).find((form) => form === found?.form);
};

const tooLarge = (name: string): ToldError =>
  new ToldError(`${name} is too large: a drawing has up to ${MOST.file / 1e6} MB`);
/** What is handed to the tool, up to where it is too much. */
async function handed(): Promise<string> {
  const input: AsyncIterable<Uint8Array | string> = process.stdin;
  const parts: Buffer[] = [];
  let size = 0;
  // oxlint-disable-next-line no-restricted-syntax -- it stops as soon as there is too much, before the computer has no room
  for await (const part of input) {
    const piece = Buffer.from(part);
    size += piece.length;
    if (size > MOST.file) throw tooLarge('what is handed over');
    parts.push(piece);
  }
  return wordsIn(Buffer.concat(parts));
}
export async function textOf(name: string): Promise<string> {
  try {
    if (name === '-') return await handed();
    const { size } = await stat(name);
    if (size > MOST.file) throw tooLarge(name);
    return wordsIn(await readFile(name));
  } catch (error) {
    if (error instanceof ToldError) throw error;
    throw new ToldError(`${name} cannot be read`, { cause: error });
  }
}
/** The text with the logos in it that it names. */
async function whole(source: string): Promise<{ text: string; unknown: readonly string[] }> {
  const text = withoutMark(source).startsWith('{') ? withoutMark(source) : source;
  if (!text.trimStart().startsWith('{') || !text.includes('"icon"')) return { text, unknown: [] };
  const file = jsonIn(text);
  // Reading it says where it is wrong
  if (file === undefined) return { text, unknown: [] };
  const { file: done, unknown } = await withIcons(file);
  return { text: JSON.stringify(done), unknown };
}

export async function checked(name: string): Promise<Checked> {
  const { text, unknown } = await whole(await textOf(name));
  const { diagram, findings } = await checkFile(text, name);
  return {
    diagram,
    findings: [
      ...unknown.map((icon) => ({
        level: 'error' as const,
        ids: [],
        text: `there is no icon “${icon}”. Look for its name with: icons <words>`,
      })),
      ...findings,
    ],
  };
}
export async function opened(name: string): Promise<Diagram> {
  const { diagram, findings } = await checked(name);
  if (diagram === undefined)
    throw new ToldError(`${name}: ${findings.map(({ text }) => text).join('; ')}`);
  return diagram;
}

export async function isThere(name: string): Promise<boolean> {
  try {
    await stat(name);
    return true;
  } catch {
    return false;
  }
}

const isText = (name: string): boolean => /\.(?:mmd|mermaid|sql|dynamo|mongo|ts)$/iu.test(name);
/**
 * The drawing in `out` that was made from the text in `name` before, with what the text says now: places, looks and comments stay.
 * Nothing when there is no such drawing yet.
 */
export async function followed(name: string, out: string): Promise<Diagram | undefined> {
  if (name === out || !isText(name) || isText(out)) return undefined;
  if (!(await isThere(out))) return undefined;
  const before = await opened(out);
  return followsText(before) ? withTold(before, withoutMark(await textOf(name))) : undefined;
}

export async function save(name: string, diagram: Diagram): Promise<void> {
  if (isText(name) && isTold(diagram)) {
    await put(name, writeTold(diagram));
    return;
  }
  const form = formOf(name);
  if (form === undefined)
    throw new ToldError(`${name}: a drawing is saved as .megu, .drawio or .md. Name one with -o`);
  await put(name, writeDiagram(diagram, form));
}

/**
 * What is not the same in the file since then. A text such as SQL says no places: what it says is put into the drawing of
 * before, so that only what the text says otherwise is told.
 */
export async function changesSince(
  name: string,
  since: string,
): Promise<{ readonly now: Diagram; readonly changes: readonly Change[] }> {
  const before = await earlier(name, since);
  if (!isText(name) || !followsText(before)) {
    const now = await opened(name);
    return { now, changes: changesFrom(before, now) };
  }
  const now = withTold(before, withoutMark(await textOf(name)));
  const texts = new Set(
    now.pages.flatMap(({ things }) =>
      things.flatMap(({ id, told }) => (told?.text === undefined ? [] : [id])),
    ),
  );
  const changes = changesFrom(before, now).flatMap((change): Change[] => {
    const what = change.what.filter((one) => one !== 'place' && one !== 'size');
    const isNothing = change.kind === 'changed' && what.length === 0;
    return isNothing || texts.has(change.id) ? [] : [{ ...change, what }];
  });
  return { now, changes };
}

/** How the file was at a commit, or another file. */
export async function earlier(name: string, since: string): Promise<Diagram> {
  let text: string;
  try {
    const own = `${since}:./${basename(name)}`;
    const folder = name.slice(0, name.length - basename(name).length) || '.';
    // oxlint-disable-next-line typescript/strict-void-return -- execFile gives back the process, and promisify is made for it
    const shown = await promisify(execFile)('git', ['show', own], {
      cwd: folder,
      encoding: 'utf8',
      maxBuffer: MOST.file,
    });
    text = shown.stdout;
  } catch {
    try {
      text = await textOf(since);
    } catch (error) {
      if (error instanceof ToldError && error.cause === undefined) throw error;
      throw new ToldError(`${since} is no commit with ${name} in it, and no file`, {
        cause: error,
      });
    }
  }
  const { text: done } = await whole(text);
  return readDiagram(done, { name });
}

/** A drawing that a person gives back: its link, or its text. */
export async function given(what: string): Promise<Diagram> {
  const text = what === '-' ? await textOf('-') : what;
  const at = text.indexOf('#drawing=');
  if (at === -1) return readDiagram(text);
  const hash = /^\S+/u.exec(text.slice(at))?.[0] ?? '';
  if (!hasDrawing(hash)) throw new ToldError('there is no drawing in this link');
  try {
    const { file, name } = await readLink(hash);
    return await readDiagram(await file.text(), { name });
  } catch (error) {
    if (error instanceof LinkError) throw new ToldError(error.message, { cause: error });
    throw error;
  }
}
