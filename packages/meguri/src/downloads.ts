/** What the File menu makes of the drawing, and what it opens. */
import {
  archiveOf,
  buildSite,
  cutFonts,
  type Diagram,
  DIAGRAM_FILES,
  DiagramError,
  type DiagramFormat,
  drawExports,
  drawGif,
  drawHtml,
  drawPicture,
  drawPng,
  drawPptx,
  drawSvg,
  drawVideo,
  OPENED_FILES,
  type PictureOptions,
  readDiagram,
  siteFiles,
  type Stage,
  type VideoKind,
  writeDiagram,
  writeMermaid,
} from '@meguri-dev/core';

import { saveFile, saveText } from './save';
import type { SlideWords } from './slideWords';

/** What the menu downloads at once. `exports` are the pictures that shapes are exported as. */
export type FileKind = DiagramFormat | 'mmd' | 'exports' | 'pptx';
/** The kinds with `drawio` are pictures that carry the drawing, so that they can be opened again. */
type DownloadKind =
  | FileKind
  | 'svg'
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'gif'
  | VideoKind
  | 'html'
  | 'site'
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
  'margin' | 'scale' | 'background' | 'theme' | 'grid' | 'quality'
> & {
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

const ENDS: Partial<Readonly<Record<DownloadKind, string>>> = { jpeg: 'jpg' };
type Told = {
  /** Is told how much of a video is done, from 0 to 1. */
  readonly onStep?: ((done: number) => void) | undefined;
};
function pictureOf(
  kind: DownloadKind,
  diagram: Diagram,
  look: PictureOptions & Told,
): Promise<Blob> {
  if (kind === 'mp4' || kind === 'webm') return drawVideo(diagram, kind, look);
  if (kind === 'gif') return drawGif(diagram, look);
  if (kind === 'jpeg' || kind === 'webp') return drawPicture(diagram, kind, look);
  return drawPng(diagram, { ...look, embed: kind === 'drawio.png' });
}
/** The kinds that are no picture. */
const DRAWINGS: ReadonlySet<DownloadKind> = new Set([
  'json',
  'drawio',
  'flow',
  'mmd',
  'md',
  'pptx',
]);
/** Those that others see with the fonts in them. What can be opened again keeps all of its fonts. */
const GIVEN: ReadonlySet<DownloadKind> = new Set(['svg', 'html', 'site', 'exports']);
/** What the file is called, and the words for what is written in it. */
type Titled = Told & {
  readonly name: string;
  readonly words: Pick<SlideWords, 'slideLayouts' | 'slidePrompts'>;
};
/** Hands the drawing, or the picture of a page, to the reader. Says what went wrong, or nothing. */
export async function download(
  stage: Stage,
  { name, words, onStep }: Titled,
  ...[kind, chosen = false, look]: Wanted
): Promise<Failure | undefined> {
  const { editor } = stage;
  const own = editor.diagram();
  const { diagram } = GIVEN.has(kind) ? await cutFonts(own) : { diagram: own };
  const shown = {
    ...look,
    page: editor.place(),
    only: chosen ? editor.selection() : undefined,
    formulas: editor.formulas(),
    screens: DRAWINGS.has(kind) ? undefined : await stage.screenPictures(),
  };
  const embed = kind.startsWith('drawio.');
  if (kind === 'json' || kind === 'drawio' || kind === 'flow' || kind === 'md') {
    const { extension, type } = DIAGRAM_FILES[kind];
    const isMdx = kind === 'md' && diagram.markdown?.isMdx === true;
    await saveText(writeDiagram(diagram, kind), `${name}${extension}${isMdx ? 'x' : ''}`, type);
  } else if (kind === 'mmd') {
    try {
      await saveText(writeMermaid(diagram, shown), `${name}.mmd`, 'text/vnd.mermaid');
    } catch (error) {
      if (!(error instanceof DiagramError)) throw error;
      return 'notInMermaid';
    }
  } else if (kind === 'exports') {
    try {
      const files = await drawExports(diagram, {
        only: shown.only,
        formulas: shown.formulas,
        screens: shown.screens,
      });
      const [first] = files;
      if (files.length === 1 && first !== undefined) await saveFile(first.file, first.name);
      else if (files.length > 1) await saveFile(await archiveOf(files), `${name}.zip`);
    } catch {
      return 'notMade';
    }
  } else if (kind === 'html') {
    const { formulas, screens } = shown;
    await saveText(
      drawHtml(diagram, { title: name, formulas, screens }),
      `${name}.html`,
      'text/html',
    );
  } else if (kind === 'site') {
    const site = await buildSite(diagram, { ...shown, title: name });
    if (site === undefined) return 'notMade';
    await saveFile(await archiveOf(siteFiles(site)), `${name}.zip`);
  } else if (kind === 'pptx') {
    try {
      const names = { layouts: words.slideLayouts, prompts: words.slidePrompts };
      const file = await drawPptx(diagram, { names, formulas: shown.formulas });
      await saveFile(file, `${name}.pptx`);
    } catch {
      return 'notMade';
    }
  } else if (kind.endsWith('svg'))
    await saveText(
      drawSvg(diagram, { moves: true, ...shown, embed }),
      `${name}.${kind}`,
      'image/svg+xml',
    );
  else {
    try {
      await saveFile(
        await pictureOf(kind, diagram, { ...shown, onStep }),
        `${name}.${ENDS[kind] ?? kind}`,
      );
    } catch {
      return 'notMade';
    }
  }
  return undefined;
}
