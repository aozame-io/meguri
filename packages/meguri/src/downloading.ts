/** Makes the file that was asked for, and hands it to the reader. Loaded with the first one. */
import {
  archiveOf,
  buildSite,
  cutFonts,
  type Diagram,
  DIAGRAM_FILES,
  DiagramError,
  drawPicture,
  drawPng,
  drawPptx,
  drawSvg,
  type PictureOptions,
  siteFiles,
  type Stage,
  writeDiagram,
  writeMermaid,
} from '@meguri-dev/core';
import {
  componentName,
  drawExports,
  drawGif,
  drawHtml,
  drawReact,
  drawVideo,
} from '@meguri-dev/core/later';

import type { DownloadKind, Failure, PictureLook, Wanted } from './downloads';
import { drawnPages } from './drawnPages';
import { saveFile, saveText } from './save';
import type { SlideWords } from './slideWords';

const ENDS: Partial<Readonly<Record<DownloadKind, string>>> = { jpeg: 'jpg' };
type Told = {
  /** Is told how much of a video is done, from 0 to 1. */
  readonly onStep?: ((done: number) => void) | undefined;
};
function pictureOf(
  kind: DownloadKind,
  diagram: Diagram,
  look: Omit<PictureOptions, 'theme'> & Pick<PictureLook, 'theme'> & Told,
): Promise<Blob> {
  const { theme, ...rest } = look;
  // A picture has the colors of one theme
  const own = { ...rest, theme: theme === 'dark' ? ('dark' as const) : ('light' as const) };
  if (kind === 'mp4' || kind === 'webm') return drawVideo(diagram, kind, own);
  if (kind === 'gif') return drawGif(diagram, own);
  if (kind === 'jpeg' || kind === 'webp') return drawPicture(diagram, kind, own);
  return drawPng(diagram, { ...own, embed: kind === 'drawio.png' });
}
/** The kinds that are no picture. */
const DRAWINGS: ReadonlySet<DownloadKind> = new Set([
  'json',
  'drawio',
  'flow',
  'mmd',
  'md',
  'csv',
  'pptx',
]);
/** Those that others see with the fonts in them. What can be opened again keeps all of its fonts. */
const GIVEN: ReadonlySet<DownloadKind> = new Set(['svg', 'html', 'drawio.html', 'site', 'exports']);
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
  // A page of HTML can show a table too
  const isWhole = (DRAWINGS.has(kind) && kind !== 'pptx') || kind === 'html';
  const drawn = isWhole ? { diagram: own, page: editor.place() } : drawnPages(own, editor.place());
  const { diagram } = GIVEN.has(kind) ? await cutFonts(drawn.diagram) : drawn;
  const shown = {
    ...look,
    page: drawn.page,
    only: chosen ? editor.selection() : undefined,
    formulas: editor.formulas(),
    screens: DRAWINGS.has(kind) ? undefined : await stage.screenPictures(),
  };
  const embed = kind.startsWith('drawio.');
  if (kind === 'json' || kind === 'drawio' || kind === 'flow' || kind === 'md') {
    const { extension, type } = DIAGRAM_FILES[kind];
    const isMdx = kind === 'md' && diagram.markdown?.isMdx === true;
    await saveText(writeDiagram(diagram, kind), `${name}${extension}${isMdx ? 'x' : ''}`, type);
  } else if (kind === 'csv') {
    const { extension, type } = DIAGRAM_FILES.csv;
    const page = editor.drawn();
    // Of several tables, the one that is seen
    await saveText(
      writeDiagram({ ...diagram, pages: [page] }, 'csv'),
      `${name}${diagram.pages.length > 1 ? `-${page.name}` : ''}${extension}`,
      type,
    );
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
  } else if (kind === 'html' || kind === 'drawio.html') {
    const { formulas, screens } = shown;
    await saveText(
      drawHtml(diagram, { title: name, formulas, screens, embed }),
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
  } else if (kind === 'react')
    await saveText(
      drawReact(diagram, { ...shown, name }),
      `${componentName(name)}.tsx`,
      'text/plain',
    );
  else if (kind.endsWith('svg'))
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
