/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Diagram, Formulas, ScreenPictures, ThingId } from '@meguri-dev/core';

import { Dialog } from '#najimu-ui';

import type { Wanted } from './downloads';
import { later } from './later';
import type { PictureFormProps } from './pictureForm';
import { windowTitle } from './windowTitle';
import type { DiagramWords } from './words';

/** What there was when the window was opened. */
export type Pictured = {
  readonly diagram: Diagram;
  /** The place of the page, from 0. */
  readonly page: number;
  readonly chosen: readonly ThingId[];
  readonly formulas: Formulas | undefined;
  /** Pictures of the real screens; `undefined` until they are made. */
  readonly screens?: ScreenPictures | undefined;
};
export type PictureWindowProps = {
  id: string;
  /** Nothing before it was opened for the first time. */
  of: Pictured | undefined;
  words: DiagramWords;
  onDownload: (...wanted: Wanted) => void;
};

const PictureForm = later<PictureFormProps>(async () => {
  const loaded = await import('./pictureForm');
  return { View: loaded.PictureForm };
});

/** A window that shows the picture before it is downloaded, with what can be said about it. */
export function PictureWindow({ of, ...rest }: PictureWindowProps) {
  const { id, words } = rest;
  return (
    <Dialog id={id} title={windowTitle(words.exportWith)} wide>
      {of === undefined ? null : <PictureForm {...rest} of={of} />}
    </Dialog>
  );
}
