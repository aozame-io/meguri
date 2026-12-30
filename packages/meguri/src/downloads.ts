/** What the File menu makes of the drawing, and what it opens. */
import {
  type Diagram,
  DiagramError,
  type DiagramFormat,
  drawPng,
  OPENED_FILES,
  type PictureOptions,
  readDiagram,
  type Stage,
  type VideoKind,
} from '@meguri-dev/core';

/** What the menu downloads at once. `exports` are the pictures that shapes are exported as. */
export type FileKind = DiagramFormat | 'mmd' | 'exports' | 'pptx';
/** The kinds with `drawio` are pictures that carry the drawing, so that they can be opened again. */
export type DownloadKind =
  | FileKind
  | 'svg'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | VideoKind
  | 'html'
  | 'react'
  | 'site'
  | 'drawio.html'
  | 'drawio.svg'
  | 'drawio.png';
/** What went wrong with a file, by the name of the words that say so. */
export type Failure =
  | 'noClipboard'
  | 'noPictureCopy'
  | 'bareKit'
  | 'notOpened'
  | 'tooNew'
  | 'tooOld'
  | 'tooLarge'
  | 'noPicture'
  | 'filmTooLarge'
  | 'notMade'
  | 'notInMermaid'
  | 'noFormulas';

/** What the field for a file takes. */
export const OPENED = Object.values(OPENED_FILES).flat().join(',');

export async function openedFile(file: Blob): Promise<Diagram | Failure> {
  try {
    return await readDiagram(file);
  } catch (error) {
    if (!(error instanceof DiagramError)) return 'notOpened';
    if (error.isTooLarge) return 'tooLarge';
    return error.isNewer ? 'tooNew' : error.isTooOld ? 'tooOld' : 'notOpened';
  }
}

/** How a picture looks, where that is not as usual. */
export type PictureLook = Pick<
  PictureOptions,
  'margin' | 'scale' | 'background' | 'grid' | 'quality'
> & {
  /** `reader` for a file that goes by the screen of whoever opens it. */
  readonly theme?: 'light' | 'dark' | 'reader' | undefined;
  /** Whether an SVG moves by itself. Left out, it does. */
  readonly moves?: boolean | undefined;
};
/** What is asked for: `chosen` for a picture of what is chosen only. */
export type Wanted = [kind: DownloadKind, chosen?: boolean, look?: PictureLook];
/** Safari only takes a picture right after the press, so it gets the promise of one. */
async function putPicture(picture: Promise<Blob>): Promise<void> {
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]);
}
/** Puts a picture of what is chosen on the clipboard. */
export async function copyPicture(stage: Stage): Promise<Failure | undefined> {
  const { editor } = stage;
  const diagram = editor.diagram();
  const [page, only] = [editor.place(), editor.selection()];
  try {
    const draw = async (): Promise<Blob> => {
      const screens = await stage.screenPictures();
      return drawPng(diagram, { page, only, formulas: editor.formulas(), screens });
    };
    const picture = draw();
    await Promise.all([picture, putPicture(picture)]);
  } catch {
    return 'noPictureCopy';
  }
  return undefined;
}
