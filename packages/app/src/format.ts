/** The files the app opens and saves. The end of the name says which form is written. */
import {
  DIAGRAM_FILES,
  formatOf,
  writeDiagram,
  type Diagram,
  type DiagramFormat,
} from 'meguri/preact';

const { json, drawio, flow, md } = DIAGRAM_FILES;

/** What a computer opens with the app: only what is a drawing for certain. */
export const HANDLED = {
  [json.type]: [json.extension],
  [drawio.type]: [drawio.extension],
} as const;

/** What can be chosen in the app. A picture is opened when it carries its drawing, and a file of Visio, PowerPoint, Mermaid or PlantUML is only read. */
export const OPENS = {
  ...HANDLED,
  [flow.type]: ['.json'],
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
  // The old ones are opened to say what can be done with them
  'application/vnd.visio': ['.vsd'],
  'application/vnd.ms-powerpoint': ['.ppt'],
  'application/gliffy+json': ['.gliffy'],
  'text/csv': ['.csv'],
  'text/vnd.mermaid': ['.mmd', '.mermaid'],
  [md.type]: [md.extension, '.markdown'],
  'text/x-plantuml': ['.puml', '.plantuml', '.pu'],
} as const;

/** The form of a file of this name. Missing for one that a drawing must not be written into, such as a picture. */
export function formOf(name: string): DiagramFormat | undefined {
  const lower = name.toLowerCase();
  if (lower.endsWith(json.extension)) return 'json';
  if (lower.endsWith(flow.extension)) return 'flow';
  if (/\.(?:md|markdown)$/u.test(lower)) return 'md';
  return lower.endsWith(drawio.extension) || lower.endsWith('.xml') ? 'drawio' : undefined;
}

/** The name to save under: `plan.drawio.svg` becomes `plan.drawio`. */
export const savedName = (name: string, diagram: Diagram): string =>
  formOf(name) === undefined
    ? `${name.replace(/(?:\.drawio)?\.[a-z\d]+$/iu, '')}${DIAGRAM_FILES[formatOf(diagram)].extension}`
    : name;

/** The text of a file of this name. */
export const textFor = (name: string, diagram: Diagram): string =>
  writeDiagram(diagram, formOf(name) ?? formatOf(diagram));

/** The kinds of file to save as, that of this name first: the window offers the first one. */
export function kindsFor(
  name: string,
  description: string,
): { description: string; accept: Record<string, readonly string[]> }[] {
  const form = formOf(name) ?? 'json';
  const forms = {
    json: [json, drawio],
    drawio: [drawio, json],
    flow: [flow, json, drawio],
    md: [md, json, drawio],
  } as const;
  return forms[form].map(({ type, extension }) => ({
    description: `${description} (${extension})`,
    accept: { [type]: [extension] },
  }));
}
