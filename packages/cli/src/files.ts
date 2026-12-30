/** Reads and writes the files that the tool is given. */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { promisify } from 'node:util';

import { hasDrawing, readLink } from '@meguri-dev/app/link';
import {
  checkFile,
  DIAGRAM_FILES,
  isTold,
  readDiagram,
  writeDiagram,
  writeTold,
  type Checked,
  type Diagram,
  type DiagramFormat,
} from '@meguri-dev/core';

import { withIcons } from './icons';

/** Something that whoever calls the tool can put right. It is told without the place in our code. */
export class ToldError extends Error {
  override name = 'ToldError';
}

const formOf = (name: string): DiagramFormat | undefined => {
  const ends = Object.entries(DIAGRAM_FILES).map(([form, { extension }]) => ({ form, extension }));
  const plain = name.toLowerCase().replace(/\.mdx$/u, '.md');
  const found = ends.find(({ extension }) => plain.endsWith(extension));
  return (['json', 'drawio', 'flow', 'md'] as const).find((form) => form === found?.form);
};

async function textOf(name: string): Promise<string> {
  try {
    if (name === '-') {
      const parts = await Array.fromAsync(process.stdin);
      return Buffer.concat(parts.map((part: Uint8Array | string) => Buffer.from(part))).toString();
    }
    return await readFile(name, 'utf8');
  } catch (error) {
    throw new ToldError(`${name} cannot be read`, { cause: error });
  }
}
/** The text with the logos in it that it names. */
async function whole(text: string): Promise<{ text: string; unknown: readonly string[] }> {
  if (!text.trimStart().startsWith('{') || !text.includes('"icon"')) return { text, unknown: [] };
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    // Reading it says where it is wrong
    return { text, unknown: [] };
  }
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

export async function save(name: string, diagram: Diagram): Promise<void> {
  if (/\.(?:mmd|mermaid|sql)$/iu.test(name) && isTold(diagram)) {
    await writeFile(name, writeTold(diagram));
    return;
  }
  const form = formOf(name);
  if (form === undefined)
    throw new ToldError(`${name}: a drawing is saved as .megu, .drawio or .md. Name one with -o`);
  await writeFile(name, writeDiagram(diagram, form));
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
      maxBuffer: 1e9,
    });
    text = shown.stdout;
  } catch {
    try {
      text = await readFile(since, 'utf8');
    } catch (error) {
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
  const { file, name } = await readLink(hash);
  return readDiagram(await file.text(), { name });
}
