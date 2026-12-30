/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { readDrawio, type Stage } from '@meguri-dev/core';

import { TextWindow } from './fromText';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

export type Written = { readonly text: string; readonly turn: number };
type XmlWindowProps = {
  id: string;
  stage: Stage;
  /** Nothing before it was opened for the first time. */
  written: Written | undefined;
  words: DiagramWords;
};
/** A window with all pages as XML, to read and to change. What is changed there is one step to go back. */
export function XmlWindow({ id, stage, written, words }: XmlWindowProps) {
  // The item of the menu can only open a window that is there
  const { text: before, turn } = written ?? { text: '', turn: 0 };
  return (
    <TextWindow
      id={id}
      title={windowTitle(words.asXml)}
      field={words.xmlField}
      hint={words.xmlHint}
      text={before}
      turn={turn}
      action={words.takeXml}
      unknown={words.unknownXml}
      take={async (text) => {
        if (text === before) return;
        const next = await readDrawio(text);
        // Saved in the form that it came in
        stage.editor.editAll(({ format }) => ({ ...next, format }));
      }}
      words={words}
    />
  );
}
