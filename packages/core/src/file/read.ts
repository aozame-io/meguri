/** Opens a `.drawio` file. Everything in it that we do not know is kept, and is written back. */
import { newId } from '../id';
import { newDiagram, type Diagram, type Page, type Thing } from '../model';
import { cellsIn } from './cells';
import { colorOf } from './color';
import { commentsIn } from './comments';
import { inflated } from './deflate';
import { DiagramError } from './error';
import { numberOf } from './find';
import { asOurs } from './frames';
import { measuresIn } from './handover';
import { drawingInHtml, isHtml } from './inHtml';
import { keptOf } from './kept';
import { openingIn } from './opening';
import { folderIn } from './pageFolder';
import { guidesIn } from './pageGuides';
import { readCell } from './readCell';
import { rulesIn } from './rules';
import { sharedIn } from './shared';
import { backdropIn, paperIn } from './sheets';
import { notesIn, slideIn } from './slides';
import { soundThings } from './sound';
import type { KnownStyles } from './styleRead';
import { pageId } from './values';
import { elementsOf, parseXml, textIn, XmlError, type XmlElement } from './xml';

function thingsOf(root: XmlElement | undefined): readonly Thing[] {
  const known: KnownStyles = new Map();
  const things = (root === undefined ? [] : elementsOf(root)).flatMap((element) => {
    const kept = keptOf(element);
    return kept === undefined ? [] : [readCell(kept, known)];
  });
  return asOurs(soundThings(things));
}

async function pageOf(page: XmlElement, at: number): Promise<Page> {
  const [inside] = elementsOf(page, 'mxGraphModel');
  const packed = textIn(page).trim();
  const model =
    inside ??
    (packed === ''
      ? { name: 'mxGraphModel', attrs: {}, children: [] }
      : parseXml(packed.startsWith('<') ? packed : await inflated(packed)));
  const [root] = elementsOf(model, 'root');
  const things = thingsOf(root);
  return {
    id: pageId(page.attrs['id'] ?? newId(), 'the id of a page'),
    name: page.attrs['name'] ?? `Page-${String(at + 1)}`,
    folder: folderIn(things[0]?.kept?.around),
    cells: cellsIn(things[0]?.kept?.around),
    things,
    grid: model.attrs['grid'] !== '0',
    gridSize: Math.max(1, numberOf(model.attrs['gridSize'], 10)),
    background: colorOf(model.attrs['background']),
    math: model.attrs['math'] === '1' ? true : undefined,
    rules: rulesIn(things[0]?.kept?.around),
    comments: commentsIn(things[0]?.kept?.around),
    slide: slideIn(things[0]?.kept?.around, model),
    notes: notesIn(things[0]?.kept?.around),
    opening: openingIn(things[0]?.kept?.around),
    guides: guidesIn(things[0]?.kept?.around),
    measures: measuresIn(things[0]?.kept?.around),
    paper: paperIn(model, slideIn(things[0]?.kept?.around, model) !== undefined),
    backdrop: backdropIn(model),
    kept: { page, model, root },
  };
}

async function read(text: string): Promise<Diagram> {
  if (isHtml(text)) return read(drawingInHtml(text));
  const file = parseXml(text);
  if (file.name === 'mxfile') {
    const pages = await Promise.all(elementsOf(file, 'diagram').map(pageOf));
    return pages.length === 0 ? newDiagram() : { pages, ...sharedIn(pages), kept: file };
  }
  if (file.name === 'mxGraphModel') {
    const pages = [await pageOf({ name: 'diagram', attrs: {}, children: [file] }, 0)];
    return { pages, ...sharedIn(pages), kept: undefined };
  }
  // A picture saved with its drawing in it (`.drawio.svg`)
  const content = file.name === 'svg' ? file.attrs['content'] : undefined;
  if (content !== undefined) return read(content);
  throw new DiagramError(`not a drawing: <${file.name}>`);
}

/**
 * Reads the text of a `.drawio` file, short or plain, or of a `.drawio.svg`. Throws a `DiagramError` when it is
 * something else. An empty text is an empty drawing.
 */
export async function readDrawio(text: string): Promise<Diagram> {
  try {
    const diagram = text.trim() === '' ? newDiagram() : await read(text);
    return { ...diagram, format: 'drawio' };
  } catch (error) {
    if (error instanceof DiagramError) throw error;
    throw new DiagramError(error instanceof XmlError ? error.message : 'the drawing is damaged', {
      cause: error,
    });
  }
}
