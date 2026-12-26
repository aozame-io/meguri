/**
 * The drawing as a PowerPoint file, a slide for each page. Shapes, texts, lines and tables are those of PowerPoint, so that
 * they can be edited there. Only what it has no words for, as formulas and frames that cut something off, is a picture.
 */
import type { Formulas } from '../draw/formulas';
import type { Painter } from '../draw/png';
import { lettersHere, type Measure } from '../draw/text';
import { writeXml, type XmlElement } from '../file/xml';
import { zipOf } from '../file/zip';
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
import { emu, x } from './parts';
import { Media, Relations } from './sheet';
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
/** Signs that XML cannot hold, as some texts bring them from a clipboard. */
const UNWRITABLE = /[^\P{Cc}\t\n\r]/gu;
/** The files of the package by their names, with what each leads to beside it. */
class Package {
  readonly files: { readonly name: string; readonly bytes: Uint8Array }[] = [];
  readonly #types: [path: string, type: string][] = [];
  add(path: string, type: string, file: XmlElement, relations?: Relations): void {
    this.#write(path, file);
    this.#types.push([`/${path}`, type]);
    if (relations !== undefined) this.relate(path, relations);
  }
  relate(path: string, relations: Relations): void {
    const slash = path.lastIndexOf('/') + 1;
    this.#write(`${path.slice(0, slash)}_rels/${path.slice(slash)}.rels`, relations.file());
  }
  #write(name: string, file: XmlElement): void {
    const text = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${writeXml(file).replaceAll(UNWRITABLE, '')}`;
    this.files.push({ name, bytes: new TextEncoder().encode(text) });
  }
  /** The list of what is in it, which a reader looks for first. */
  packed(): Uint8Array<ArrayBuffer> {
    const endings = {
      rels: 'application/vnd.openxmlformats-package.relationships+xml',
      xml: 'application/xml',
      png: 'image/png',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
    };
    const list = x(
      'Types',
      { xmlns: 'http://schemas.openxmlformats.org/package/2006/content-types' },
      ...Object.entries(endings).map(([ending, type]) =>
        x('Default', { Extension: ending, ContentType: type }),
      ),
      ...this.#types.map(([path, type]) => x('Override', { PartName: path, ContentType: type })),
    );
    const own = new Package();
    own.#write('[Content_Types].xml', list);
    return zipOf([...own.files, ...this.files]);
  }
}

const slideName = (at: number): string => `slide${String(at + 1)}.xml`;
/** The drawing as a `.pptx` file. A page that is no slide is put in the middle of one. */
export async function drawPptx(diagram: Diagram, options: PptxOptions = {}): Promise<Blob> {
  const { names = NAMES, formulas, painter } = options;
  const measure = options.measure ?? lettersHere();
  const { styles, pages } = diagram;
  const size = sizeOf(diagram);
  const layouts = layoutPages(size, styles);
  const media = new Media();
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
  const work = { diagram, size, layouts, media, slideOf, measure, formulas, painter };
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
  pack.files.push(...media.files);
  return new Blob([pack.packed()], { type: PPTX_TYPE });
}
