/**
 * The drawing as a PowerPoint file, a slide for each page. Shapes, texts, lines and tables are those of PowerPoint, so that
 * they can be edited there. Only what it has no words for, as formulas and frames that cut something off, is a picture.
 */
import type { Formulas } from '../draw/formulas';
import type { Painter } from '../draw/png';
import { isShowing } from '../draw/showing';
import { lettersHere, type Measure } from '../draw/text';
import type { Diagram } from '../model';
import { SLIDE_SIZES, type Slide } from '../slide';
import { themeOf } from '../theme';
import { themeFile } from './design';
import {
  FIRST_ID,
  layoutFile,
  layoutPages,
  masterFile,
  NAMES,
  NAMESPACES,
  type SlideNames,
} from './layouts';
import { NOTES_THEME, notesFile, notesMasterFile, PAPER } from './notes';
import { Package } from './package';
import { emu, x } from './parts';
import { Charts, Media, Relations } from './sheet';
import { slideFile } from './slide';

export type PptxOptions = {
  /** What the layouts are called and what empty places say, in the language of the reader. Left out, in English. */
  readonly names?: SlideNames | undefined;
  /** How wide a text is. Left out, the browser is asked; where there is none, it is guessed. */
  readonly measure?: Measure | undefined;
  /** What draws the formulas in the texts: `await mathjax()` from `meguri/math`. Left out, they stay as they are written. */
  readonly formulas?: Formulas | undefined;
  /** What draws the few things that only a picture can show, where there is no browser: `await resvg()` from `meguri/resvg`. */
  readonly painter?: Painter | undefined;
};
const PPTX_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/** The longest side that the format allows, 56 inches. */
const LONGEST = 5376;
function sizeOf({ pages }: Diagram): Slide {
  const { width, height } =
    pages.find(({ slide }) => slide !== undefined)?.slide ?? SLIDE_SIZES.wide;
  const by = Math.min(1, LONGEST / Math.max(width, height));
  return { width: Math.round(width * by), height: Math.round(height * by) };
}

const KIND = 'application/vnd.openxmlformats-officedocument.presentationml';
const CHART_TYPE = 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml';
const slideName = (at: number): string => `slide${String(at + 1)}.xml`;
/** A diagram that a slide shows is in the file already, on that slide. */
function withoutSources(diagram: Diagram): Diagram {
  const shown = new Set(
    diagram.pages.flatMap(({ slide, things }) =>
      slide === undefined ? [] : things.flatMap((thing) => (isShowing(thing) ? [thing.shows] : [])),
    ),
  );
  if (shown.size === 0) return diagram;
  const pages = diagram.pages.filter(({ id, slide }) => slide !== undefined || !shown.has(id));
  return { ...diagram, pages };
}

/** The drawing as a `.pptx` file. A page that is no slide is put in the middle of one. */
export async function drawPptx(whole: Diagram, options: PptxOptions = {}): Promise<Blob> {
  const diagram = withoutSources(whole);
  const { names = NAMES, formulas, painter } = options;
  const measure = options.measure ?? lettersHere();
  const { styles, pages } = diagram;
  const size = sizeOf(diagram);
  const layouts = layoutPages(size, styles);
  const [media, charts] = [new Media(), new Charts()];
  const pack = new Package();
  const slideOf = (id: string): string | undefined => {
    const at = pages.findIndex((page) => page.id === id);
    return at === -1 ? undefined : slideName(at);
  };
  const main = new Relations();
  const master = main.add('slideMaster', 'slideMasters/slideMaster1.xml');
  const hasNotes = pages.some(({ notes = '' }) => notes !== '');
  const notesMaster = hasNotes
    ? main.add('notesMaster', 'notesMasters/notesMaster1.xml')
    : undefined;
  const work = { diagram, size, layouts, media, charts, slideOf, measure, formulas, painter };
  const slideIds: string[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- one after the other: a browser has room for few large canvases at once
  for (const [at, page] of pages.entries()) {
    // oxlint-disable-next-line no-await-in-loop
    const { file, relations } = await slideFile(page, work);
    slideIds.push(main.add('slide', `slides/${slideName(at)}`));
    const { notes = '' } = page;
    if (notes !== '') {
      const name = `notesSlide${String(at + 1)}.xml`;
      relations.add('notesSlide', `../notesSlides/${name}`);
      const back = new Relations();
      back.add('notesMaster', '../notesMasters/notesMaster1.xml');
      back.add('slide', `../slides/${slideName(at)}`);
      pack.add(`ppt/notesSlides/${name}`, `${KIND}.notesSlide+xml`, notesFile(notes), back);
    }
    pack.add(`ppt/slides/${slideName(at)}`, `${KIND}.slide+xml`, file, relations);
  }

  const ofMaster = new Relations();
  const layoutIds = layouts.map((layout, at) => {
    const name = `slideLayout${String(at + 1)}.xml`;
    const back = new Relations();
    back.add('slideMaster', '../slideMasters/slideMaster1.xml');
    pack.add(
      `ppt/slideLayouts/${name}`,
      `${KIND}.slideLayout+xml`,
      layoutFile(layout, names, styles),
      back,
    );
    return ofMaster.add('slideLayout', `../slideLayouts/${name}`);
  });
  ofMaster.add('theme', '../theme/theme1.xml');
  const masterXml = masterFile(layouts, layoutIds, names, styles);
  pack.add('ppt/slideMasters/slideMaster1.xml', `${KIND}.slideMaster+xml`, masterXml, ofMaster);
  const themeType = 'application/vnd.openxmlformats-officedocument.theme+xml';
  pack.add('ppt/theme/theme1.xml', themeType, themeFile(themeOf(styles)));
  main.add('theme', 'theme/theme1.xml');
  if (hasNotes) {
    const back = new Relations();
    back.add('theme', '../theme/theme2.xml');
    pack.add(
      'ppt/notesMasters/notesMaster1.xml',
      `${KIND}.notesMaster+xml`,
      notesMasterFile(),
      back,
    );
    pack.add('ppt/theme/theme2.xml', themeType, themeFile(NOTES_THEME));
  }

  const presentation = x(
    'p:presentation',
    { ...NAMESPACES, saveSubsetFonts: true },
    x('p:sldMasterIdLst', {}, x('p:sldMasterId', { id: FIRST_ID, 'r:id': master })),
    notesMaster === undefined
      ? undefined
      : x('p:notesMasterIdLst', {}, x('p:notesMasterId', { 'r:id': notesMaster })),
    x('p:sldIdLst', {}, ...slideIds.map((id, at) => x('p:sldId', { id: 256 + at, 'r:id': id }))),
    x('p:sldSz', { cx: emu(size.width), cy: emu(size.height) }),
    x('p:notesSz', { cx: emu(PAPER.width), cy: emu(PAPER.height) }),
  );
  pack.add('ppt/presentation.xml', `${KIND}.presentation.main+xml`, presentation, main);
  const outer = new Relations();
  outer.add('officeDocument', 'ppt/presentation.xml');
  pack.relate('', outer);
  charts.files.forEach(({ file, book }, at) => {
    const name = `Workbook${String(at + 1)}.xlsx`;
    const own = new Relations();
    own.add('package', `../embeddings/${name}`);
    pack.add(`ppt/charts/chart${String(at + 1)}.xml`, CHART_TYPE, file, own);
    pack.files.push({ name: `ppt/embeddings/${name}`, bytes: book });
  });
  pack.files.push(...media.files);
  return new Blob([pack.packed()], { type: PPTX_TYPE });
}
