/** What the File menu makes of the drawing, and what it opens. */
import {
  type Diagram,
  DIAGRAM_FILES,
  DiagramError,
  type DiagramFormat,
  drawPng,
  drawSvg,
  type PngOptions,
  readDiagram,
  type Stage,
  writeDiagram,
} from '@meguri-dev/core';

import { saveBlob, saveText } from './save';

/** The last two are pictures that carry the drawing, so that they can be opened again. */
export type DownloadKind = DiagramFormat | 'svg' | 'png' | 'drawio.svg' | 'drawio.png';
/** What went wrong with a file, by the name of the words that say so. */
export type Failure =
  | 'noClipboard'
  | 'noPictureCopy'
  | 'bareKit'
  | 'notOpened'
  | 'tooNew'
  | 'noPicture'
  | 'notMade'
  | 'noFormulas';

/** What the field for a file takes. */
export const OPENED = '.megu,.drawio,.json,.xml,.svg,.png,.vsdx,.vsdm,.vstx';

export async function openedFile(file: Blob): Promise<Diagram | Failure> {
  try {
    return await readDiagram(file);
  } catch (error) {
    return error instanceof DiagramError && error.isNewer ? 'tooNew' : 'notOpened';
  }
}

/** How a picture looks, where that is not as usual. */
export type PictureLook = Pick<PngOptions, 'margin' | 'scale' | 'background' | 'theme'>;
/** What is asked for: `chosen` for a picture of what is chosen only. */
export type Wanted = [kind: DownloadKind, chosen?: boolean, look?: PictureLook];
/** Safari only takes a picture right after the press, so it gets the promise of one. */
async function putPicture(picture: Promise<Blob>): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
}
/** Puts a picture of what is chosen on the clipboard. */
export async function copyPicture({ editor }: Stage): Promise<Failure | undefined> {
  const diagram = editor.diagram();
  const [page, only] = [diagram.pages.indexOf(editor.page()), editor.selection()];
  try {
    const picture = drawPng(diagram, { page, only, formulas: editor.formulas() });
    await Promise.all([picture, putPicture(picture)]);
  } catch {
    return 'noPictureCopy';
  }
  return undefined;
}

/** Hands the drawing, or the picture of a page, to the reader. Says what went wrong, or nothing. */
export async function download(
  { editor }: Stage,
  name: string,
  ...[kind, chosen = false, look]: Wanted
): Promise<Failure | undefined> {
  const diagram = editor.diagram();
  const shown = {
    ...look,
    page: diagram.pages.indexOf(editor.page()),
    only: chosen ? editor.selection() : undefined,
    formulas: editor.formulas(),
  };
  const embed = kind.startsWith('drawio.');
  if (kind === 'json' || kind === 'drawio' || kind === 'flow') {
    const { extension, type } = DIAGRAM_FILES[kind];
    saveText(writeDiagram(diagram, kind), `${name}${extension}`, type);
  } else if (kind.endsWith('svg'))
    saveText(drawSvg(diagram, { ...shown, embed }), `${name}.${kind}`, 'image/svg+xml');
  else {
    try {
      saveBlob(await drawPng(diagram, { ...shown, embed }), `${name}.${kind}`);
    } catch {
      return 'notMade';
    }
  }
  return undefined;
}
