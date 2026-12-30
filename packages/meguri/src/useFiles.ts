/** What the editor does with files: opens one, saves, and gives one to the reader. */
import type { Diagram, Stage } from '@meguri-dev/core';
import { readMarkdown } from '@meguri-dev/core/internal';

import type { DiagramEditorProps, FileItem } from './diagramEditorProps';
import { openedFile, type Failure, type Wanted } from './downloads';
import { show } from './opening';
import type { PrintLook } from './printing';
import { askFile } from './save';
import type { DiagramWords } from './words';

type Given = Pick<DiagramEditorProps, 'onOpen' | 'onSave' | 'fileItems' | 'documentFolder'> & {
  name: string;
  words: DiagramWords;
};
/** What is said of a file: what went wrong, or how much of it is made, from 0 to 1. */
export type Said = Failure | number;
type Around = {
  input: { current: HTMLInputElement | null };
  setFailed: (what: Said | undefined) => void;
  /** The reader opened another drawing. */
  opened: (diagram: Diagram) => void;
};
export type Files = {
  /** What the drawing is called, for the files that are made of it. */
  name: string;
  fileItems: readonly FileItem[] | undefined;
  documentFolder: DiagramEditorProps['documentFolder'];
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (...wanted: Wanted) => void;
  onPrint: (look: PrintLook) => void;
  save: (...wanted: Wanted) => Promise<void>;
};
export function useFiles(
  stage: Stage | undefined,
  { name, words, onOpen, onSave, fileItems, documentFolder }: Given,
  { input, setFailed, opened }: Around,
): {
  files: Files;
  choose: (files: readonly File[]) => void;
  write: () => void;
  tabulate: () => void;
} {
  const open = async ([file]: readonly File[]): Promise<void> => {
    if (file === undefined || stage === undefined) return;
    const next = await openedFile(file);
    setFailed(typeof next === 'string' ? next : undefined);
    if (typeof next === 'string') return;
    show(stage, next);
    opened(stage.editor.diagram());
  };
  const save = async (...wanted: Wanted): Promise<void> => {
    if (stage === undefined) return;
    const onStep = (done: number): void => setFailed(Math.round(done * 100) / 100);
    const { download } = await import('./downloading');
    setFailed(await download(stage, { name, words, onStep }, ...wanted));
  };
  const print = async (look: PrintLook): Promise<void> => {
    const { printStage } = await import('./printing');
    await printStage(stage, name, look);
  };
  return {
    files: {
      name,
      fileItems,
      documentFolder,
      onOpen: onOpen ?? (() => askFile(input.current)),
      onSave: onSave && (() => stage && onSave(stage.editor.diagram())),
      onDownload: (...wanted) => void save(...wanted),
      onPrint: (look) => void print(look),
      save,
    },
    choose: (chosen) => void open(chosen),
    write() {
      if (stage === undefined) return;
      show(stage, readMarkdown(''));
      opened(stage.editor.diagram());
    },
    /** The page that is shown becomes a table. It can be undone. */
    tabulate() {
      if (stage === undefined) return;
      const { id } = stage.editor.page();
      stage.editor.editAll((diagram) => ({
        ...diagram,
        pages: diagram.pages.map((page) =>
          page.id === id ? { ...page, cells: { rows: [] } } : page,
        ),
      }));
    },
  };
}
