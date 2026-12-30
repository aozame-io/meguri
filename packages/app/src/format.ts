/** The files the app opens and saves. The end of the name says which form is written. */
import {
  DIAGRAM_FILES,
  formatOf,
  isTold,
  writeDiagram,
  writeTold,
  type Diagram,
  type DiagramFormat,
} from 'meguri/preact';

const { json, drawio, flow, md, csv } = DIAGRAM_FILES;
const mdx = { extension: '.mdx', type: 'text/mdx' };
const tsv = { extension: '.tsv', type: 'text/tab-separated-values' };
/** Texts that a drawing is made of. They say what there is, and the app keeps where it is and how it looks. */
const TOLD = {
  mmd: { extension: '.mmd', type: 'text/vnd.mermaid' },
  sql: { extension: '.sql', type: 'application/sql' },
  dynamo: { extension: '.dynamo', type: 'text/x-dynamodb-design' },
  mongo: { extension: '.mongo', type: 'text/x-mongodb-design' },
  ts: { extension: '.ts', type: 'text/typescript' },
} as const;
type Form = DiagramFormat | keyof typeof TOLD;

/** What a computer opens with the app: only what is a drawing for certain. */
export const HANDLED = {
  [json.type]: [json.extension],
  [drawio.type]: [drawio.extension],
} as const;

/** The form of a file of this name. Missing for one that a drawing must not be written into, such as a picture. */
export function formOf(name: string): Form | undefined {
  const lower = name.toLowerCase();
  if (lower.endsWith(json.extension)) return 'json';
  if (lower.endsWith(flow.extension)) return 'flow';
  if (/\.(?:mdx?|markdown)$/u.test(lower)) return 'md';
  if (/\.(?:csv|tsv)$/u.test(lower)) return 'csv';
  if (/\.(?:mmd|mermaid)$/u.test(lower)) return 'mmd';
  if (lower.endsWith('.sql')) return 'sql';
  if (lower.endsWith('.dynamo')) return 'dynamo';
  if (lower.endsWith('.mongo')) return 'mongo';
  // A schema of Drizzle: no other one can be read
  if (lower.endsWith('.ts')) return 'ts';
  return lower.endsWith(drawio.extension) || lower.endsWith('.xml') ? 'drawio' : undefined;
}

const isToldForm = (form: Form | undefined): form is keyof typeof TOLD =>
  form !== undefined && form in TOLD;
/** Whether a file of this name has only what its text tells of a drawing. */
export const isToldFile = (name: string | undefined): boolean => isToldForm(formOf(name ?? ''));

/** The name as the reader needs it to know the form: other names say nothing of it. */
export const readAs = (name: string | undefined): { name: string | undefined } => ({
  name: formOf(name ?? '') === undefined ? undefined : name,
});

/** The name to save under: `plan.drawio.svg` becomes `plan.drawio`. */
export const savedName = (name: string, diagram: Diagram): string =>
  formOf(name) === undefined || (isToldFile(name) && !isTold(diagram))
    ? `${name.replace(/(?:\.drawio)?\.[a-z\d]+$/iu, '')}${DIAGRAM_FILES[formatOf(diagram)].extension}`
    : name;

/** The name of a drawing that somebody made a text of. Its end says so. */
export const namedAs = (
  name: string | undefined,
  untitled: string,
  diagram: Diagram,
): string | undefined =>
  diagram.format === 'md' && formOf(name ?? '') !== 'md'
    ? `${name ?? untitled}${md.extension}`
    : name;

/** Another name that says the same form: a file of Markdown stays one, whatever it is called. */
export function sameForm(before: string | undefined, name: string): string {
  const [end = ''] = /(?:\.flow)?\.[a-z]+$/iu.exec(before ?? '') ?? [];
  return formOf(before ?? '') === undefined || formOf(name) !== undefined ? name : `${name}${end}`;
}

/** Whether there is more in it than the table that a file of CSV keeps. */
export const isMoreThanTable = ({ pages }: Diagram): boolean =>
  pages.length > 1 ||
  pages.some(({ cells }) => cells?.looks !== undefined) ||
  pages.some(({ things }) => things.some(({ kind }) => kind !== 'layer'));

/** All of a drawing of this name, as the app keeps it. */
export function textFor(name: string, diagram: Diagram): string {
  const form = formOf(name);
  if (form === 'csv') return writeDiagram(diagram, isMoreThanTable(diagram) ? 'json' : 'csv');
  return form === undefined || isToldForm(form)
    ? writeDiagram(diagram)
    : writeDiagram(diagram, form);
}
/** The text of a file of this name. Throws a `DiagramError` when that cannot tell the drawing. */
export function fileFor(name: string, diagram: Diagram): string {
  if (formOf(name) === 'csv') return writeDiagram(diagram, 'csv');
  return isToldFile(name) ? writeTold(diagram) : textFor(name, diagram);
}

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
    md: [/x$/iu.test(name) ? mdx : md, json, drawio],
    csv: [/\.tsv$/iu.test(name) ? tsv : csv, json, drawio],
    mmd: [TOLD.mmd, json, drawio],
    sql: [TOLD.sql, json, drawio],
    dynamo: [TOLD.dynamo, json, drawio],
    mongo: [TOLD.mongo, json, drawio],
    ts: [TOLD.ts, json, drawio],
  } as const;
  return forms[form].map(({ type, extension }) => ({
    description: `${description} (${extension})`,
    accept: { [type]: [extension] },
  }));
}
