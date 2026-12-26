/** Opens and saves a drawing in any of the forms. */
import type { Diagram, DiagramFormat } from '../model';
import { isPlant } from '../plant/text';
import { isZip } from '../visio/zip';
import { isMermaid } from '../written/written';
import { DiagramError } from './error';
import { readFlow, isFlow } from './flowRead';
import { writeFlow } from './flowWrite';
import { readMermaid } from './mermaid';
import { isOwn, parseJson, readOwn } from './ownRead';
import { writeOwn } from './ownWrite';
import { readPlant } from './plant';
import { isPng, textInPng } from './pngText';
import { readDrawio } from './read';
import { writeDrawio } from './write';

/** The end of the name and the type of the files in each form. */
export const DIAGRAM_FILES = {
  json: { extension: '.megu', type: 'application/vnd.meguri+json' },
  drawio: { extension: '.drawio', type: 'application/vnd.jgraph.mxfile' },
  flow: { extension: '.flow.json', type: 'application/json' },
} as const satisfies Record<DiagramFormat, { extension: string; type: string }>;

/** The name of the text in a PNG file that holds the drawing, in the way of `encodeURIComponent`. */
export const PNG_NAME = 'mxfile';

async function textOf(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (!isPng(bytes)) return new TextDecoder().decode(bytes);
  const inside = await textInPng(bytes, PNG_NAME);
  if (inside === undefined) throw new DiagramError('a picture without a drawing in it');
  try {
    return decodeURIComponent(inside);
  } catch (error) {
    throw new DiagramError('the drawing in the picture is damaged', { cause: error });
  }
}

/**
 * Reads a drawing in the form of our own, in that of `.drawio`, or in that of `*.flow.json`: from a text, or from a file, which can also be a
 * picture that carries its drawing (`.drawio.svg`, `.drawio.png`) or a file of Visio (`.vsdx`) Mermaid (`.mmd`) or PlantUML (`.puml`), which becomes one of our own form. Throws a `DiagramError` when it is something else.
 */
export async function readDiagram(source: string | Blob): Promise<Diagram> {
  let text = source;
  if (typeof text !== 'string') {
    const bytes = new Uint8Array(await text.arrayBuffer());
    if (isZip(bytes)) {
      // Few open such a file, so what reads it is loaded with the first one
      const { readVisio } = await import('../visio/read');
      return readVisio(bytes);
    }
    text = await textOf(bytes);
  }
  if (isPlant(text)) return readPlant(text);
  if (isMermaid(text)) return readMermaid(text);
  if (!isOwn(text)) return readDrawio(text);
  const file = parseJson(text);
  return isFlow(file) ? readFlow(file) : readOwn(file);
}

const WRITERS: Readonly<Record<DiagramFormat, (diagram: Diagram) => string>> = {
  json: writeOwn,
  drawio: writeDrawio,
  flow: writeFlow,
};
/** The drawing as the text of a file: in the form it was opened from, and one that began here in our own. */
export const writeDiagram = (diagram: Diagram, format: DiagramFormat = formatOf(diagram)): string =>
  WRITERS[format](diagram);
/** The form that a drawing is saved in when nothing else is asked for. */
export const formatOf = (diagram: Diagram): DiagramFormat => diagram.format ?? 'json';
