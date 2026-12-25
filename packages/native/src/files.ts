/** The file that the drawing came from and is saved to. */
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';

import {
  DIAGRAM_FILES,
  formatOf,
  newDiagram,
  readDiagram,
  writeDiagram,
  type Diagram,
  type DiagramFormat,
} from '@meguri-dev/core';
import type { Window } from '@meguri-dev/window';

import type { Words } from './words';

/** The form of a file of this name. Missing for one that a drawing must not be written into, such as a picture. */
function formOf(name: string): DiagramFormat | undefined {
  const lower = name.toLowerCase();
  if (lower.endsWith(DIAGRAM_FILES.json.extension)) return 'json';
  if (lower.endsWith(DIAGRAM_FILES.flow.extension)) return 'flow';
  const isDrawio = lower.endsWith(DIAGRAM_FILES.drawio.extension) || lower.endsWith('.xml');
  return isDrawio ? 'drawio' : undefined;
}
/** The name to save under: `plan.drawio.svg` becomes `plan.drawio`. */
const savedName = (name: string, diagram: Diagram): string =>
  formOf(name) === undefined
    ? `${name.replace(/(?:\.drawio)?\.[a-z\d]+$/iu, '')}${DIAGRAM_FILES[formatOf(diagram)].extension}`
    : name;

/** When the file was last written; nothing when it is not there. */
async function writtenAt(path: string): Promise<number | undefined> {
  try {
    const { mtimeMs } = await stat(path);
    return mtimeMs;
  } catch {
    return undefined;
  }
}

type FilesOptions = {
  words: Words;
  window: Pick<Window, 'ask' | 'choose' | 'quit' | 'title' | 'warn'>;
  /** Puts another drawing on the page. */
  show: (diagram: Diagram) => void;
  now: () => Diagram;
};
export type Files = ReturnType<typeof createFiles>;

export function createFiles({ words, window, show, now }: FilesOptions) {
  /** Where the drawing is saved, and when that file was written last as far as we know. */
  let place: { path: string; written: number | undefined } | undefined;
  let name: string | undefined;
  let saved = now();

  const tellTitle = (): void =>
    window.title(`${now() === saved ? '' : '• '}${name ?? words.untitled} – meguri`);
  const agrees = (question: Words['unsaved']): Promise<boolean> =>
    window.ask({ ...question, no: words.no });
  /** Whether what is on the page may go. */
  const mayGo = async (): Promise<boolean> => now() === saved || (await agrees(words.unsaved));
  const begin = (diagram: Diagram, from: typeof place, called: string | undefined): void => {
    [place, name] = [from, called];
    show(diagram);
    saved = now();
    tellTitle();
  };
  const read = async (path: string): Promise<void> => {
    try {
      const written = await writtenAt(path);
      const diagram = await readDiagram(Bun.file(path));
      // A picture with a drawing in it, or a file of Visio, is only read
      begin(diagram, formOf(path) === undefined ? undefined : { path, written }, basename(path));
    } catch {
      window.warn(words.notOpened.title, words.notOpened.text);
    }
  };
  const writeTo = async (path: string): Promise<void> => {
    const diagram = now();
    try {
      await Bun.write(path, writeDiagram(diagram, formOf(path) ?? formatOf(diagram)));
      place = { path, written: await writtenAt(path) };
      [name, saved] = [basename(path), diagram];
      tellTitle();
    } catch {
      window.warn(words.notSaved.title, words.notSaved.text);
    }
  };
  const saveAs = async (): Promise<void> => {
    const kinds = [{ name: words.drawing, extensions: ['megu', 'drawio', 'flow.json'] }];
    const path = await window.choose('save', savedName(name ?? words.untitled, now()), kinds);
    if (path !== null) await writeTo(path);
  };

  return {
    /** The drawing was changed, or changed back. */
    edited: tellTitle,
    async create(): Promise<void> {
      if (await mayGo()) begin(newDiagram(words.page), undefined, undefined);
    },
    async choose(): Promise<void> {
      if (!(await mayGo())) return;
      const extensions = ['megu', 'drawio', 'xml', 'json', 'svg', 'png', 'vsdx'];
      const path = await window.choose('open', '', [{ name: words.drawing, extensions }]);
      if (path !== null) await read(path);
    },
    async open(path: string): Promise<void> {
      if (await mayGo()) await read(path);
    },
    async save(): Promise<void> {
      if (place === undefined) {
        await saveAs();
        return;
      }
      const { path, written } = place;
      const at = await writtenAt(path);
      if (at === undefined || at === written || (await agrees(words.overwrite)))
        await writeTo(path);
    },
    saveAs,
    async close(): Promise<void> {
      if (await mayGo()) window.quit();
    },
  };
}
