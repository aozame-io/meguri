/** Shapes of one's own, and the library files (`.xml` with `<mxlibrary>`) that they are passed on in. */
import { boxAround } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { boundsOfAll, sceneOf } from '../draw/scene';
import { guessed } from '../draw/text';
import { moved } from '../editor/edits';
import { isRaw, listIn, textIn, type Raw } from '../loose';
import { newDiagram, type Diagram, type Page } from '../model';
import { cornersOn } from '../shapes/place';
import { isZip } from '../visio/zip';
import { inflated } from './deflate';
import { DiagramError, refuseTooLarge } from './error';
import { numberOf } from './find';
import { newShape } from './fresh';
import { readDrawio } from './read';
import { writeDrawio } from './write';
import { el, elementsOf, parseXml, textIn as textInside, writeXml } from './xml';

export type OwnShape = {
  readonly name: string;
  /** What it is made of, as the text of a `.drawio` file. */
  readonly drawing: string;
};

const textOf = (value: unknown): string | undefined => {
  const text = textIn(value);
  return text?.trim() === '' ? undefined : text;
};

async function opened(drawing: string): Promise<Diagram | undefined> {
  try {
    return await readDrawio(drawing);
  } catch {
    return undefined;
  }
}
/** The text of an entry as it is, or unpacked. */
async function unpacked(xml: string): Promise<string | undefined> {
  if (xml.trim().startsWith('<')) return xml;
  try {
    return await inflated(xml);
  } catch {
    return undefined;
  }
}

/** A picture alone, which a library keeps without a drawing around it. */
function pictureDrawing(image: string, entry: Raw): string {
  const [width, height] = [entry['w'], entry['h']].map((side) => numberOf(String(side), 80));
  const diagram = newDiagram();
  const [page] = diagram.pages;
  const layer = page?.things[0]?.id;
  if (page === undefined || layer === undefined) return '';
  const box = { x: 0, y: 0, width: width ?? 80, height: height ?? 80 };
  const shape = { ...newShape('image', layer, box), image };
  return writeDrawio({ ...diagram, pages: [{ ...page, things: [...page.things, shape] }] });
}

async function shapeOf(entry: unknown, at: number): Promise<OwnShape | undefined> {
  if (!isRaw(entry)) return undefined;
  const name = textOf(entry['title']) ?? String(at + 1);
  const [xml, data] = [textOf(entry['xml']), textOf(entry['data'])];
  if (xml === undefined)
    return data?.startsWith('data:image/') === true
      ? { name, drawing: pictureDrawing(data, entry) }
      : undefined;
  const drawing = await unpacked(xml);
  return drawing === undefined || (await opened(drawing)) === undefined
    ? undefined
    : { name, drawing };
}

/**
 * Reads a library: a text, or a file, which can also be a stencil of Visio (`.vssx`). An entry that is no drawing is left
 * out; what is no library throws a `DiagramError`.
 */
export async function readLibrary(source: string | Blob): Promise<OwnShape[]> {
  refuseTooLarge(source);
  if (typeof source === 'string') return entriesIn(source);
  const bytes = new Uint8Array(await source.arrayBuffer());
  if (!isZip(bytes)) return entriesIn(new TextDecoder().decode(bytes));
  // Loaded with the first such file, as for a drawing
  const { readStencils } = await import('../visio/read');
  const stencils = await readStencils(bytes);
  return stencils.map(({ name, diagram }) => ({ name, drawing: writeDrawio(diagram) }));
}
async function entriesIn(text: string): Promise<OwnShape[]> {
  let entries: unknown;
  try {
    const file = parseXml(text);
    if (file.name === 'mxlibrary') entries = JSON.parse(textInside(file));
  } catch (error) {
    throw new DiagramError('not a library of shapes', { cause: error });
  }
  const all = listIn(entries);
  if (all === undefined) throw new DiagramError('not a library of shapes');
  const shapes = await Promise.all(all.map(shapeOf));
  return shapes.filter((shape) => shape !== undefined);
}

/** The page with everything moved into its corner, and how large that is together. */
function inCorner(page: Page): { page: Page; size: Size } {
  const scene = sceneOf(page, { measure: guessed, live: false });
  const bounds = boundsOfAll(scene) ?? { x: 0, y: 0, width: 0, height: 0 };
  const corner = boxAround([...scene.placed.values()].flatMap(cornersOn)) ?? bounds;
  const ids = page.things.filter((thing) => thing.kind !== 'layer').map((thing) => thing.id);
  return { page: moved(page, ids, { x: -corner.x, y: -corner.y }), size: bounds };
}

async function entryOf({ name, drawing }: OwnShape): Promise<Raw | undefined> {
  const diagram = await opened(drawing);
  const [first] = diagram?.pages ?? [];
  if (diagram === undefined || first === undefined) return undefined;
  const { page, size } = inCorner(first);
  const [sheet] = elementsOf(parseXml(writeDrawio({ ...diagram, pages: [page] })), 'diagram');
  const [model] = sheet === undefined ? [] : elementsOf(sheet, 'mxGraphModel');
  return {
    xml: model === undefined ? drawing : writeXml(model),
    w: Math.round(size.width),
    h: Math.round(size.height),
    title: name,
  };
}

/** Writes shapes as a library file, which diagrams.net opens too. One whose drawing cannot be read is left out. */
export async function writeLibrary(shapes: readonly OwnShape[]): Promise<string> {
  const entries = await Promise.all(shapes.map(entryOf));
  const known = entries.filter((entry) => entry !== undefined);
  return writeXml(el('mxlibrary', {}, [JSON.stringify(known)]));
}
