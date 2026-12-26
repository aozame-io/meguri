/** PowerPoint files as other programs write them, made here from their parts. */
import { readDiagram } from '../src/file/open';
import type { Diagram, Line, Page, Shape, Thing } from '../src/model';
import { zipOf } from './visioSamples';

const SPACES =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ' +
  'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ' +
  'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"';
const KIND = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
/** Pixels in the measure of the file. */
export const emu = (pixels: number): string => String(Math.round(pixels * 9525));

export type Box = readonly [x: number, y: number, width: number, height: number];
export const xfrm = ([x, y, width, height]: Box, more = '', name = 'a:xfrm'): string =>
  `<${name} ${more}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(width)}" cy="${emu(height)}"/></${name}>`;
export const preset = (name: string, guides: Readonly<Record<string, number>> = {}): string =>
  `<a:prstGeom prst="${name}"><a:avLst>${Object.entries(guides)
    .map(([guide, value]) => `<a:gd name="${guide}" fmla="val ${String(value)}"/>`)
    .join('')}</a:avLst></a:prstGeom>`;
export const solid = (color: string, changes = ''): string => {
  const kind = /^[\dA-F]{6}$/u.test(color) ? 'srgbClr' : 'schemeClr';
  return `<a:solidFill><a:${kind} val="${color}">${changes}</a:${kind}></a:solidFill>`;
};
export const words = (text: string, look = '', paragraph = ''): string =>
  `<a:p>${paragraph}<a:r><a:rPr lang="en-US" ${look}/><a:t>${text}</a:t></a:r></a:p>`;
export type ShapeParts = {
  readonly box?: Box | undefined;
  /** Attributes of its place: how it is turned and mirrored. */
  readonly turn?: string;
  readonly form?: string;
  /** What fills it, its line and its shadow. */
  readonly look?: string;
  readonly style?: string;
  readonly text?: string;
  readonly body?: string;
  readonly place?: string;
  /** Attributes and content of its name. */
  readonly about?: string;
  readonly link?: string;
};
export function sp(id: number, parts: ShapeParts = {}): string {
  const { box, turn = '', form = '', look = '', style = '', text, body = '<a:bodyPr/>' } = parts;
  const { place = '', about = `name="Shape ${String(id)}"`, link = '' } = parts;
  return `<p:sp><p:nvSpPr><p:cNvPr id="${String(id)}" ${about}>${link}</p:cNvPr><p:cNvSpPr/><p:nvPr>${place}</p:nvPr></p:nvSpPr><p:spPr>${
    box === undefined ? '' : xfrm(box, turn)
  }${form}${look}</p:spPr>${style}${
    text === undefined ? '' : `<p:txBody>${body}${text}</p:txBody>`
  }</p:sp>`;
}
export const connector = (
  id: number,
  box: Box,
  parts: {
    readonly form?: string;
    readonly turn?: string;
    readonly ties?: string;
    readonly look?: string;
  } = {},
): string =>
  `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${String(id)}" name="Connector ${String(id)}"/><p:cNvCxnSpPr>${
    parts.ties ?? ''
  }</p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr>${xfrm(box, parts.turn)}${
    parts.form ?? preset('straightConnector1')
  }${parts.look ?? ''}</p:spPr></p:cxnSp>`;
export const pic = (id: number, box: Box, blip: string, look = preset('rect')): string =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${String(id)}" name="Picture ${String(id)}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill>${blip}</p:blipFill><p:spPr>${xfrm(box)}${look}</p:spPr></p:pic>`;
export const group = (
  id: number,
  box: Box,
  inner: Box,
  things: string,
  more = '',
  turn = '',
): string =>
  `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${String(id)}" name="Group ${String(id)}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr>${xfrm(
    box,
    turn,
  ).replace(
    '</a:xfrm>',
    `<a:chOff x="${emu(inner[0])}" y="${emu(inner[1])}"/><a:chExt cx="${emu(inner[2])}" cy="${emu(inner[3])}"/></a:xfrm>`,
  )}${more}</p:grpSpPr>${things}</p:grpSp>`;
export const frame = (id: number, box: Box, data: string): string =>
  `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${String(id)}" name="Frame ${String(id)}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>${xfrm(box, '', 'p:xfrm')}<a:graphic><a:graphicData>${data}</a:graphicData></a:graphic></p:graphicFrame>`;

type Lead = readonly [kind: string, target: string, isOutside?: boolean];
/** The slides, and what lies behind them. */
export type DeckParts = {
  readonly slides?: readonly SlideParts[];
  readonly size?: readonly [width: number, height: number];
  readonly master?: { readonly things?: string; readonly paper?: string; readonly styles?: string };
  readonly layout?: { readonly things?: string; readonly paper?: string; readonly attrs?: string };
  /** Colors of the theme that are other than usual, and all that stands after them. */
  readonly colors?: Readonly<Record<string, string>>;
  readonly formats?: string;
  readonly usual?: string;
  /** More files, by their names. */
  readonly files?: Readonly<Record<string, string | Uint8Array>>;
  readonly tableStyles?: string;
};
export type SlideParts = {
  readonly things?: string;
  readonly paper?: string;
  readonly attrs?: string;
  /** What stands after its things: its colors and its timing. */
  readonly after?: string;
  readonly leads?: Readonly<Record<string, Lead>>;
};
const COLORS: Readonly<Record<string, string>> = {
  dk1: '111111',
  lt1: 'FFFFFF',
  dk2: '222244',
  lt2: 'EEEEDD',
  accent1: 'CC0000',
  accent2: '00AA00',
  accent3: '0000BB',
  accent4: 'DD9900',
  accent5: '00AAAA',
  accent6: 'AA00AA',
  hlink: '0563C1',
  folHlink: '954F72',
};
const FORMATS = `<a:fillStyleLst>${solid('phClr')}${solid('phClr', '<a:lumMod val="50000"/>')}</a:fillStyleLst><a:lnStyleLst><a:ln w="9525">${solid('phClr')}</a:ln><a:ln w="28575">${solid('phClr')}</a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>${solid('phClr')}</a:bgFillStyleLst>`;
const rels = (leads: Readonly<Record<string, Lead>>): string =>
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${Object.entries(
    leads,
  )
    .map(
      ([id, [kind, target, isOutside = false]]) =>
        `<Relationship Id="${id}" Type="${KIND}/${kind}" Target="${target}"${isOutside ? ' TargetMode="External"' : ''}/>`,
    )
    .join('')}</Relationships>`;
const sheet = (
  name: string,
  { things = '', paper = '', attrs = '' }: SlideParts,
  after = '',
): string =>
  `<p:${name} ${SPACES} ${attrs}><p:cSld>${paper}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${things}</p:spTree></p:cSld>${after}</p:${name}>`;

export function deckFiles(parts: DeckParts): Record<string, string | Uint8Array> {
  const { slides = [{}], size = [960, 540], master = {}, layout = {}, colors = {} } = parts;
  const all = { ...COLORS, ...colors };
  const map =
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';
  const theme = `<a:theme ${SPACES} name="T"><a:themeElements><a:clrScheme name="T">${Object.entries(
    all,
  )
    .map(([name, color]) => `<a:${name}><a:srgbClr val="${color}"/></a:${name}>`)
    .join(
      '',
    )}</a:clrScheme><a:fontScheme name="T"><a:majorFont><a:latin typeface="Georgia"/></a:majorFont><a:minorFont><a:latin typeface="Verdana"/></a:minorFont></a:fontScheme><a:fmtScheme name="T">${
    parts.formats ?? FORMATS
  }</a:fmtScheme></a:themeElements></a:theme>`;
  const looks = parts.tableStyles;
  return {
    '_rels/.rels': rels({ rId1: ['officeDocument', 'ppt/presentation.xml'] }),
    'ppt/presentation.xml': `<p:presentation ${SPACES}><p:sldIdLst>${slides
      .map((_, i) => `<p:sldId id="${String(256 + i)}" r:id="s${String(i + 1)}"/>`)
      .join(
        '',
      )}</p:sldIdLst><p:sldSz cx="${emu(size[0])}" cy="${emu(size[1])}"/>${parts.usual ?? ''}</p:presentation>`,
    'ppt/_rels/presentation.xml.rels': rels({
      ...Object.fromEntries(
        slides.map((_, i): [string, Lead] => [
          `s${String(i + 1)}`,
          ['slide', `slides/slide${String(i + 1)}.xml`],
        ]),
      ),
      ...(looks === undefined ? {} : { t: ['tableStyles', 'tableStyles.xml'] as const }),
    }),
    ...(looks === undefined
      ? {}
      : { 'ppt/tableStyles.xml': `<a:tblStyleLst ${SPACES}>${looks}</a:tblStyleLst>` }),
    'ppt/theme/theme1.xml': theme,
    'ppt/slideMasters/slideMaster1.xml': sheet(
      'sldMaster',
      { ...master },
      `${map}<p:txStyles>${master.styles ?? ''}</p:txStyles>`,
    ),
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels({
      rId1: ['slideLayout', '../slideLayouts/slideLayout1.xml'],
      rId2: ['theme', '../theme/theme1.xml'],
    }),
    'ppt/slideLayouts/slideLayout1.xml': sheet('sldLayout', layout),
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels({
      rId1: ['slideMaster', '../slideMasters/slideMaster1.xml'],
    }),
    ...Object.fromEntries(
      slides.flatMap((slide, i) => {
        const name = `slide${String(i + 1)}.xml`;
        return [
          [`ppt/slides/${name}`, sheet('sld', slide, slide.after)],
          [
            `ppt/slides/_rels/${name}.rels`,
            rels({
              layout: ['slideLayout', '../slideLayouts/slideLayout1.xml'],
              ...slide.leads,
            }),
          ],
        ];
      }),
    ),
    ...parts.files,
  };
}
/** Opens an archive of these files. */
export const readFiles = (
  files: Readonly<Record<string, string | Uint8Array>>,
  isPacked = true,
): Promise<Diagram> => readDiagram(new Blob([zipOf(files, isPacked)]));
export const deckOf = (parts: DeckParts): Promise<Diagram> => readFiles(deckFiles(parts));
/** The first slide of a file with these things on it. */
export async function slideWith(things: string, more: DeckParts & SlideParts = {}): Promise<Page> {
  const { paper, attrs, after, leads, ...parts } = more;
  const slide = {
    things,
    ...(paper === undefined ? {} : { paper }),
    ...(attrs === undefined ? {} : { attrs }),
    ...(after === undefined ? {} : { after }),
    ...(leads === undefined ? {} : { leads }),
  };
  const { pages } = await deckOf({ ...parts, slides: [slide, ...(parts.slides ?? [])] });
  if (pages[0] === undefined) throw new Error('no slide');
  return pages[0];
}
const found = ({ things }: Pick<Page, 'things'>, id: string): Thing => {
  const one = things.find((thing) => thing.id === id);
  if (one === undefined)
    throw new Error(`no ${id} among ${things.map((thing) => thing.id).join(', ')}`);
  return one;
};
export function shapeAt(page: Pick<Page, 'things'>, id: string): Shape {
  const one = found(page, id);
  if (one.kind !== 'shape') throw new Error(`${id} is a ${one.kind}`);
  return one;
}
export function lineAt(page: Pick<Page, 'things'>, id: string): Line {
  const one = found(page, id);
  if (one.kind !== 'line') throw new Error(`${id} is a ${one.kind}`);
  return one;
}
