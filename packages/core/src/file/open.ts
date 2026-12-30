/** Opens and saves a drawing in any of the forms. */
import { isCsvName } from '../cells/csv';
import { loadCsv, writeCsv } from '../cells/later';
import { hasDesign, isDesignFile, mayBeDesignFile } from '../designs/known';
import { answered, asDesign, loadDesigns } from '../designs/later';
import { withShown } from '../draw/shown';
import { loadDrizzle } from '../drizzle/later';
import { isGliffy, isLucid } from '../foreign/known';
import { jsonIn } from '../loose';
import type { Diagram, DiagramFormat, Thing } from '../model';
import { loadLate, mayHaveLate } from '../more/later';
import { MOST } from '../outside';
import { loadPlant } from '../plant/later';
import { isPlant } from '../plant/text';
import { isZip } from '../visio/zip';
import { isMermaid, tellsDesign, tellsDrizzle, tellsTables } from '../written/written';
import { DiagramError, refuseTooLarge, tooLarge } from './error';
import { readFlow, isFlow } from './flowRead';
import { writeFlow } from './flowWrite';
import { withoutMark, wordsIn } from './letters';
import { isMarkdown, readMarkdown, writeMarkdown } from './markdown';
import { withMeanings } from './meant';
import { readMermaid } from './mermaid';
import { TYPE } from './ownForm';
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
  md: { extension: '.md', type: 'text/markdown' },
  csv: { extension: '.csv', type: 'text/csv' },
} as const satisfies Record<DiagramFormat, { extension: string; type: string }>;

/**
 * What `readDiagram` can open: the type → the ends of the names, as `showOpenFilePicker` takes them. A picture has to carry its
 * drawing. The old files of Visio, PowerPoint and Excel (`.vsd`, `.ppt`, `.xls`) are among them, as the error says what can be done with them.
 */
export const OPENED_FILES = {
  [DIAGRAM_FILES.json.type]: [DIAGRAM_FILES.json.extension],
  [DIAGRAM_FILES.drawio.type]: [DIAGRAM_FILES.drawio.extension],
  [DIAGRAM_FILES.flow.type]: ['.json'],
  'application/xml': ['.xml'],
  'text/html': ['.html'],
  'image/svg+xml': ['.svg'],
  'image/png': ['.png'],
  'application/vnd.ms-visio.drawing': ['.vsdx'],
  'application/vnd.ms-visio.drawing.macroenabled.12': ['.vsdm'],
  'application/vnd.ms-visio.template': ['.vstx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'application/vnd.ms-powerpoint.presentation.macroenabled.12': ['.pptm'],
  'application/vnd.openxmlformats-officedocument.presentationml.slideshow': ['.ppsx'],
  'application/vnd.openxmlformats-officedocument.presentationml.template': ['.potx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.ms-excel.sheet.macroenabled.12': ['.xlsm'],
  'application/vnd.visio': ['.vsd'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/vnd.ms-excel': ['.xls'],
  'application/gliffy+json': ['.gliffy'],
  [DIAGRAM_FILES.csv.type]: [DIAGRAM_FILES.csv.extension],
  'text/tab-separated-values': ['.tsv'],
  'text/vnd.mermaid': ['.mmd', '.mermaid'],
  [DIAGRAM_FILES.md.type]: [DIAGRAM_FILES.md.extension, '.markdown'],
  'text/mdx': ['.mdx'],
  'text/x-plantuml': ['.puml', '.plantuml', '.pu'],
  'application/sql': ['.sql'],
  'text/x-dynamodb-design': ['.dynamo'],
  'text/x-mongodb-design': ['.mongo'],
  'text/typescript': ['.ts'],
} as const;

/** The name of the text in a PNG file that holds the drawing, in the way of `encodeURIComponent`. */
export const PNG_NAME = 'mxfile';

/** All else in it is written back as it was, so there may be nothing that cannot be read. */
function markdownOf(bytes: Uint8Array<ArrayBuffer>): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (error) {
    throw new DiagramError('the text is not in UTF-8', { cause: error });
  }
}
/** How the files of the Office programs began before they were archives. */
const isOldOffice = (bytes: Uint8Array): boolean =>
  [0xd0, 0xcf, 0x11, 0xe0].every((byte, i) => bytes[i] === byte);
async function textOf(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  if (!isPng(bytes)) return wordsIn(bytes);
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
 * picture that carries its drawing (`.drawio.svg`, `.drawio.png`) or a file of Visio (`.vsdx`), PowerPoint (`.pptx`), Excel (`.xlsx`), Gliffy (`.gliffy`), Mermaid (`.mmd`), PlantUML (`.puml`) or SQL with `CREATE TABLE` (`.sql`), a schema of Drizzle (`.ts`), or the table of a document of Lucidchart (`.csv`), which becomes one of our own form.
 * A text of Markdown or MDX is known by the end of its `name`, or by the diagrams of Mermaid in it, and each of those becomes a page. Throws a `DiagramError` when it is something else.
 */
export async function readDiagram(
  source: string | Blob,
  { name = nameOf(source) }: { name?: string | undefined } = {},
): Promise<Diagram> {
  refuseTooLarge(source);
  const diagram = withShown(await readAny(source, name));
  if (diagram.pages.reduce((sum, { things }) => sum + things.length, 0) > MOST.list)
    throw tooLarge('too many things in the drawing');
  // It can be asked for the text of a group as soon as it is there
  if (hasText(diagram, isPlant)) await loadPlant();
  if (hasText(diagram, tellsDrizzle)) await loadDrizzle();
  if (hasText(diagram, mayHaveLate)) await loadLate();
  if (diagram.pages.some(({ cells }) => cells !== undefined)) await loadCsv();
  if (!diagram.pages.some(hasDesign)) return diagram;
  await loadDesigns();
  return { ...diagram, pages: diagram.pages.map(answered) };
}
const hasText = ({ pages }: Diagram, isIt: (text: string) => boolean): boolean =>
  pages.some(({ things }) =>
    things.some(
      (thing: Thing) =>
        thing.kind === 'shape' && thing.told?.text !== undefined && isIt(thing.told.text),
    ),
  );
async function readAny(source: string | Blob, name: string): Promise<Diagram> {
  const isNamed = /\.(?:mdx?|markdown)$/iu.test(name);
  const csv = isCsvName(name) ? await loadCsv() : undefined;
  let text = source;
  if (typeof text !== 'string') {
    const bytes = new Uint8Array(await text.arrayBuffer());
    if (isZip(bytes)) {
      // Loaded with the first such file: most pages never see one
      const { readOffice } = await import('../visio/office');
      return readOffice(bytes, name);
    }
    if (isOldOffice(bytes))
      throw new DiagramError(
        'a file of an old Visio, PowerPoint or Excel (.vsd, .ppt, .xls), or one with a password: save it as .vsdx, .pptx or .xlsx there first',
        {
          isTooOld: true,
        },
      );
    text = isNamed ? markdownOf(bytes) : (csv?.textIn(bytes) ?? (await textOf(bytes)));
  }
  if (mayHaveLate(text)) await loadLate();
  if (isNamed) return readMarkdown(text, /x$/iu.test(name));
  if (isLucid(text)) {
    const { readLucid } = await import('../foreign/lucid');
    return readLucid(text);
  }
  // The app keeps more of it than a table when there is more: then it is a drawing of our own
  if (csv !== undefined && !(isOwn(text) && text.includes(OWN_SIGN))) return csv.read(text, name);
  // What was not named as Markdown keeps it, for it can be some all the same
  if (!isMarkdown(text)) text = withoutMark(text);
  if (isPlant(text)) {
    await loadPlant();
    return readPlant(text);
  }
  if (tellsDesign(text) || (mayBeDesignFile(text) && isDesignFile(jsonIn(text)))) {
    await loadDesigns();
    return readMermaid(asDesign(text));
  }
  if (isMermaid(text)) return readMermaid(text);
  if (!isOwn(text)) {
    if (isMarkdown(text)) return readMarkdown(text);
    // A shape of a `.drawio` file can have such a text
    const isText = !text.trimStart().startsWith('<');
    if (isText && tellsDrizzle(text)) {
      await loadDrizzle();
      return readMermaid(text);
    }
    return isText && tellsTables(text) ? readMermaid(text) : withMeanings(await readDrawio(text));
  }
  const file = parseJson(text);
  if (isGliffy(file)) {
    const { readGliffy } = await import('../foreign/gliffy');
    return readGliffy(file);
  }
  return isFlow(file) ? readFlow(file) : withMeanings(readOwn(file));
}

const OWN_SIGN = `"type": "${TYPE}"`;
const nameOf = (source: string | Blob): string =>
  typeof source === 'object' && 'name' in source && typeof source.name === 'string'
    ? source.name
    : '';
const WRITERS: Readonly<Record<DiagramFormat, (diagram: Diagram) => string>> = {
  json: writeOwn,
  drawio: writeDrawio,
  flow: writeFlow,
  md: writeMarkdown,
  csv: writeCsv,
};
/** The drawing as the text of a file: in the form it was opened from, and one that began here in our own. */
export const writeDiagram = (diagram: Diagram, format: DiagramFormat = formatOf(diagram)): string =>
  WRITERS[format](diagram);
/** The form that a drawing is saved in when nothing else is asked for. */
export const formatOf = (diagram: Diagram): DiagramFormat => diagram.format ?? 'json';
