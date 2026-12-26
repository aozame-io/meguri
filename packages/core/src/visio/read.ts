/**
 * Opens the files of Visio (`.vsdx` and the like). They are only read: the drawing is then one of our own form, with shapes
 * and lines that can be changed like all others.
 */
import { DiagramError } from '../file/error';
import { elementsOf, XmlError, type XmlElement } from '../file/xml';
import { newLayer, newPage, type Diagram, type Page, type Thing } from '../model';
import { paletteOf } from './colors';
import type { Fastened, Fastenings } from './lines';
import { INCH } from './look';
import { ofType, partsIn, type Parts } from './parts';
import { sheetOf, stylesIn, themedIn, type Sheet } from './sheet';
import { themeOf } from './theme';
import { byNumber, thingsOf, type Source } from './things';

/** The kinds of pictures that a browser shows. */
const PICTURES: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  webp: 'image/webp',
};

function addressOf(bytes: Uint8Array, type: string): string {
  let binary = '';
  // oxlint-disable-next-line no-restricted-syntax -- in pieces, as a call takes only so many arguments
  for (let at = 0; at < bytes.length; at += 8192)
    binary += String.fromCodePoint(...bytes.subarray(at, at + 8192));
  return `data:${type};base64,${btoa(binary)}`;
}

const inches = (sheet: Sheet, name: string, standard: number): number => {
  const value = sheet.number(name, standard);
  return value > 0 ? value : standard;
};

/** One of the pages or masters: what the list says of it, and what is in it. */
type Listed = { readonly entry: XmlElement; readonly inside: XmlElement | undefined };

const idOf = ({ entry }: Listed): string => `page-${entry.attrs['ID'] ?? ''}`;

type Inside = { readonly diagram: Diagram; readonly stencils: () => readonly Stencil[] };
/** One of the shapes that a file has to draw with, as a drawing of its own. */
export type Stencil = { readonly name: string; readonly diagram: Diagram };

const drawingOf = (all: readonly Page[]): Diagram => ({
  pages: all,
  kept: undefined,
  format: 'json',
});

async function read(file: Uint8Array<ArrayBuffer>): Promise<Inside> {
  const parts = partsIn(file);
  const [main] = ofType(await parts.pointers(''), 'document');
  const document = main === undefined ? undefined : await parts.xml(main);
  if (main === undefined || document?.name !== 'VisioDocument')
    throw new DiagramError('an archive without a Visio drawing in it');
  const pointers = await parts.pointers(main);
  const pictures = new Map<XmlElement, string>();

  const listed = async (type: string, name: string): Promise<Listed[]> => {
    const [list] = ofType(pointers, type);
    const content = list === undefined ? undefined : await parts.xml(list);
    if (list === undefined || content === undefined) return [];
    const to = await parts.pointers(list);
    return Promise.all(
      elementsOf(content, name).map(async (entry) => {
        const [rel] = elementsOf(entry, 'Rel');
        const part = to.get(rel?.attrs['r:id'] ?? '')?.to;
        const inside = part === undefined ? undefined : await parts.xml(part);
        if (part !== undefined && inside !== undefined) await keepPictures(parts, part, inside);
        return { entry, inside };
      }),
    );
  };
  async function keepPictures(from: Parts, part: string, inside: XmlElement): Promise<void> {
    const shown = [...byNumber(inside).values()].flatMap((shape) =>
      elementsOf(shape, 'ForeignData'),
    );
    if (shown.length === 0) return;
    const to = await from.pointers(part);
    await Promise.all(
      shown.map(async (data) => {
        const name = to.get(elementsOf(data, 'Rel')[0]?.attrs['r:id'] ?? '')?.to ?? '';
        const type = PICTURES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()];
        const bytes = type === undefined ? undefined : await from.bytes(name);
        if (type !== undefined && bytes !== undefined) pictures.set(data, addressOf(bytes, type));
      }),
    );
  }

  const [masters, pages, themes] = await Promise.all([
    listed('masters', 'Master'),
    listed('pages', 'Page'),
    Promise.all(ofType(pointers, 'theme').map(parts.xml)),
  ]);
  const known = themes.flatMap((theme) => (theme === undefined ? [] : [themeOf(theme)]));
  const [palette, styles] = [paletteOf(document), stylesIn(document)];
  const fronts = pages.filter(({ entry }) => entry.attrs['Background'] !== '1');
  const source: Omit<Source, 'paints'> = {
    styles,
    pictures,
    masters: new Map(
      masters.flatMap(({ entry, inside }) =>
        inside === undefined ? [] : [[entry.attrs['ID'] ?? '', byNumber(inside)]],
      ),
    ),
    pages: new Map(fronts.map((page) => [page.entry.attrs['Name'] ?? '', idOf(page)])),
  };

  const thingsIn = ({ entry, inside }: Listed, layer: string, prefix: string): Page['things'] => {
    if (inside === undefined) return [];
    const own = elementsOf(entry, 'PageSheet').slice(0, 1);
    const sheet = sheetOf(own, []);
    const scale = (INCH * inches(sheet, 'PageScale', 1)) / inches(sheet, 'DrawingScale', 1);
    const [width, height] = [
      inches(sheet, 'PageWidth', 8.5) * scale,
      inches(sheet, 'PageHeight', 11) * scale,
    ];
    const scheme = sheet.text('ColorSchemeIndex');
    const theme = known.find(({ name }) => name === scheme) ?? known[0];
    return thingsOf({
      source: { ...source, paints: { palette, theme } },
      shapes: elementsOf(inside, 'Shapes').flatMap((list) => elementsOf(list, 'Shape')),
      fastenings: fasteningsIn(inside),
      frame: {
        width,
        height,
        center: { x: width / 2, y: height / 2 },
        rotation: 0,
        flipX: false,
        flipY: false,
      },
      scale,
      themed: themedIn(own[0] ?? entry),
      layers: new Map(
        sheet
          .sections('Layer')
          .flatMap(({ rows }) => rows)
          .map((row) => [
            row.name,
            { isHidden: row.number('Visible', 1) === 0, isLocked: row.number('Lock') === 1 },
          ]),
      ),
      layer,
      prefix,
    });
  };
  /** The pages that lie behind a page, from the farthest one on. */
  const behind = (page: Listed): Listed[] => {
    const found: Listed[] = [];
    let next = page.entry.attrs['BackPage'];
    // oxlint-disable-next-line no-restricted-syntax -- goes from background to background until there is none
    while (next !== undefined) {
      const name = next;
      const back = pages.find(({ entry }) => entry.attrs['ID'] === name);
      if (back === undefined || found.includes(back) || back === page) break;
      found.unshift(back);
      next = back.entry.attrs['BackPage'];
    }
    return found;
  };

  const pageOf = (page: Listed, at: number): Page => {
    const things: Thing[] = [];
    behind(page).forEach((back) => {
      const layer = newLayer(`back-${back.entry.attrs['ID'] ?? ''}`);
      things.push({ ...layer, locked: true }, ...thingsIn(back, layer.id, `${layer.id}-`));
    });
    const layer = newLayer('layer');
    things.push(layer, ...thingsIn(page, layer.id, 'v'));
    const name = page.entry.attrs['Name'] ?? `Page-${String(at + 1)}`;
    return { ...newPage(name), id: idOf(page), things };
  };
  const made = fronts.map(pageOf);
  return {
    diagram: drawingOf(made.length === 0 ? [newPage('Page-1')] : made),
    stencils: () =>
      masters.flatMap((master, i) => {
        const { Name: own, NameU: common, Hidden: hidden } = master.entry.attrs;
        const layer = newLayer('layer');
        const things = thingsIn(master, layer.id, 'm');
        const name = own ?? common ?? String(i + 1);
        return things.length === 0 || hidden === '1'
          ? []
          : [{ name, diagram: drawingOf([{ ...newPage(name), things: [layer, ...things] }]) }];
      }),
  };
}

function fasteningsIn(inside: XmlElement): Fastenings {
  const found = new Map<string, { from?: Fastened; to?: Fastened }>();
  elementsOf(inside, 'Connects').forEach((list) => {
    elementsOf(list, 'Connect').forEach(({ attrs }) => {
      const side =
        attrs['FromCell'] === 'BeginX' ? 'from' : attrs['FromCell'] === 'EndX' ? 'to' : '';
      const [line, to] = [attrs['FromSheet'], attrs['ToSheet']];
      if (side === '' || line === undefined || to === undefined) return;
      const isLoose = !(attrs['ToCell'] ?? '').startsWith('Connections');
      found.set(line, { ...found.get(line), [side]: { to, isLoose } });
    });
  });
  return found;
}

/** Reads a file of Visio. Throws a `DiagramError` when it is something else, or damaged. */
async function opened(file: Uint8Array<ArrayBuffer>): Promise<Inside> {
  try {
    return await read(file);
  } catch (error) {
    if (error instanceof DiagramError) throw error;
    throw new DiagramError(error instanceof XmlError ? error.message : 'the drawing is damaged', {
      cause: error,
    });
  }
}
export async function readVisio(file: Uint8Array<ArrayBuffer>): Promise<Diagram> {
  const { diagram } = await opened(file);
  return diagram;
}
/** The shapes of a stencil (`.vssx`), which a drawing has too for all that it draws with. */
export async function readStencils(file: Uint8Array<ArrayBuffer>): Promise<readonly Stencil[]> {
  const { stencils } = await opened(file);
  return stencils();
}
