/** What the editor does with files: opens one, saves, and gives one to the reader. */
import type { Diagram, Stage } from '@meguri-dev/core';
import { readMarkdown } from '@meguri-dev/core/internal';

import { askFiles } from './askFiles';
import type { DiagramEditorProps, FileItem } from './diagramEditorProps';
import { OPENED, openedFile, type Failure, type Wanted } from './downloads';
import { show } from './opening';
import { printStage, type PrintLook } from './printing';
import type { DiagramWords } from './words';

type Given = Pick<DiagramEditorProps, 'onOpen' | 'onSave' | 'fileItems'> & {
  name: string;
  words: DiagramWords;
};
/** What is said of a file: what went wrong, or how much of it is made, from 0 to 1. */
export type Said = Failure | number;
type Around = {
  setFailed: (what: Said | undefined) => void;
  /** The reader opened another drawing. */
  opened: (diagram: Diagram) => void;
};
export type Files = {
  fileItems: readonly FileItem[] | undefined;
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (...wanted: Wanted) => void;
  onPrint: (look: PrintLook) => void;
  save: (...wanted: Wanted) => Promise<void>;
};
export function useFiles(
  stage: Stage | undefined,
  { name, words, onOpen, onSave, fileItems }: Given,
  { setFailed, opened }: Around,
): { files: Files; write: () => void } {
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
  return {
    files: {
      fileItems,
      onOpen:
        onOpen ?? (() => askFiles({ accept: OPENED, onFiles: (chosen) => void open(chosen) })),
      onSave: onSave && (() => stage && onSave(stage.editor.diagram())),
      onDownload: (...wanted) => void save(...wanted),
      onPrint: (look) => void printStage(stage, name, look),
      save,
    },
    write() {
      if (stage === undefined) return;
      show(stage, readMarkdown(''));
      opened(stage.editor.diagram());
    },
  };
}
