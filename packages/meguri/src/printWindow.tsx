/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { Dialog } from '#najimu-ui';

import { later } from './later';
import type { Pictured } from './pictureWindow';
import type { PrintFormProps } from './printForm';
import type { PrintLook } from './printing';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

export type PrintWindowProps = {
  id: string;
  /** Nothing before it was opened for the first time. */
  of: Pictured | undefined;
  words: DiagramWords;
  onPrint: (look: PrintLook) => void;
};

const PrintForm = later<PrintFormProps>(async () => {
  const loaded = await import('./printForm');
  return { View: loaded.PrintForm };
});

/** A window that asks for the paper, and shows how the drawing lies on it. */
export function PrintWindow({ of, ...rest }: PrintWindowProps) {
  const { id, words } = rest;
  return (
    <Dialog id={id} title={windowTitle(words.print)} wide>
      {of === undefined ? null : <PrintForm {...rest} of={of} />}
    </Dialog>
  );
}
