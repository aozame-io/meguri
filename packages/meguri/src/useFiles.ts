/** What the editor does with files: opens one, saves, and gives one to the reader. */
import type { Diagram, Stage } from '@meguri-dev/core';

import type { DiagramEditorProps } from './diagramEditorProps';
import { download, openedFile, type Failure, type Wanted } from './downloads';
import { filesOf, type FieldEvent } from './events';
import { printStage, type PrintLook } from './printing';
import { askFile } from './save';
import type { DiagramWords } from './words';

type Given = Pick<DiagramEditorProps, 'onOpen' | 'onSave'> & { name: string; words: DiagramWords };
type Around = {
  input: { current: HTMLInputElement | null };
  setFailed: (what: Failure | undefined) => void;
  /** The reader opened another drawing. */
  opened: (diagram: Diagram) => void;
};
export type Files = {
  onOpen: () => void;
  onSave: (() => void) | undefined;
  /** `chosen` for a picture of what is chosen only. */
  onDownload: (...wanted: Wanted) => void;
  onPrint: (look: PrintLook) => void;
  save: (...wanted: Wanted) => Promise<void>;
};
export function useFiles(
  stage: Stage | undefined,
  { name, words, onOpen, onSave }: Given,
  { input, setFailed, opened }: Around,
): { files: Files; choose: (event: FieldEvent) => void } {
  const open = async (event: FieldEvent): Promise<void> => {
    const [file] = filesOf(event);
    if (file === undefined || stage === undefined) return;
    const next = await openedFile(file);
    setFailed(typeof next === 'string' ? next : undefined);
    if (typeof next === 'string') return;
    stage.editor.open(next);
    stage.commands.fit();
    opened(stage.editor.diagram());
  };
  const save = async (...wanted: Wanted): Promise<void> => {
    if (stage !== undefined) setFailed(await download(stage, { name, words }, ...wanted));
  };
  return {
    files: {
      onOpen: onOpen ?? (() => askFile(input.current)),
      onSave: onSave && (() => stage && onSave(stage.editor.diagram())),
      onDownload: (...wanted) => void save(...wanted),
      onPrint: (look) => void printStage(stage, name, look),
      save,
    },
    choose: (event) => void open(event),
  };
}
