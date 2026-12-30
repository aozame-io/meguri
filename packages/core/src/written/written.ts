/** A text that tells a diagram, made into one that can be edited. */
import { NO_THING } from '../brands';
import type { Measure } from '../draw/text';
import { DiagramError } from '../file/error';
import { newPage, type Diagram, type Thing } from '../model';
import { plantThings } from '../plant/plant';
import { isPlant } from '../plant/text';
import { readClasses } from './classes';
import { CONTEXT_HEADER, readContexts } from './contexts';
import { csvThings } from './csv';
import { isCsv, readCsv } from './csvText';
import { readEntities } from './entities';
import { readFlow } from './flow';
import { bare } from './lines';
import { readIdeas } from './mindmap';
import { ideaThings } from './mindThings';
import { isPlainList, readPlainList } from './plainList';
import { planThings } from './planThings';
import { readSequence } from './sequence';
import type { Sketch } from './sketch';
import { isSql, leftOutOfSql, readSql } from './sql';
import { unfinishedLine } from './sqlUnfinished';
import { playedThings } from './staged';
import { readStates } from './states';
import { thingsOf, type Home } from './things';

type Drawing = (text: string, home: Home) => Thing[];
const sketched =
  (read: (text: string) => Sketch): Drawing =>
  (text, home) =>
    thingsOf(read(text), home);
const MERMAID: readonly (readonly [RegExp, Drawing])[] = [
  [/^(?:flowchart(?:-elk)?|graph)\b/u, sketched(readFlow)],
  [/^stateDiagram(?:-v2)?\b/u, sketched(readStates)],
  [/^classDiagram(?:-v2)?\b/u, sketched(readClasses)],
  [/^erDiagram\b/u, sketched(readEntities)],
  [/^sequenceDiagram\b/u, (text, home) => playedThings(readSequence(text), home)],
  [/^mindmap(?!\S)/u, (text, home) => ideaThings(readIdeas(text).ideas, home)],
  [/^gantt\b/iu, planThings],
  [CONTEXT_HEADER, sketched(readContexts)],
];

/** The text of a code block of a Markdown file, when it is one. */
const unfenced = (text: string): string =>
  /^\s*```[^\n]*\n(?<inner>[\s\S]*?)\n[^\S\n]*```\s*$/u.exec(text)?.groups?.['inner'] ?? text;

const readerOf = (clean: string): Drawing | undefined => {
  const start = bare(clean).trimStart();
  return MERMAID.find(([header]) => header.test(start))?.[1];
};
/** Whether a text begins as one of the diagrams of Mermaid that are known here. */
export const isMermaid = (text: string): boolean => readerOf(unfenced(text)) !== undefined;

/** What a text tells, which can be nothing: all of it may have been taken away. */
export function toldBy(text: string, home: Home): Thing[] {
  if (isPlant(text)) return plantThings(text, home);
  const clean = unfenced(text);
  const reader = readerOf(clean);
  if (reader !== undefined) return reader(clean, home);
  if (isSql(clean)) return thingsOf(readSql(clean), home);
  if (isCsv(clean)) return csvThings(readCsv(clean), home);
  if (isPlainList(clean)) return thingsOf(readPlainList(clean), home);
  throw new DiagramError(
    'none of the diagrams of Mermaid and PlantUML that are known here, no CREATE TABLE of SQL, no table and no list',
  );
}

/** Whether a text is read as the tables of a database. */
export const tellsTables = (text: string): boolean =>
  !isPlant(text) && readerOf(unfenced(text)) === undefined && isSql(unfenced(text));
/**
 * The line at which SQL breaks off in the middle of something, for a text that is typed where `old` was. Nothing for any
 * other kind, and where `old` had something in it already that cannot be told from that.
 */
export function halfTypedLine(text: string, old: string): number | undefined {
  if (!tellsTables(old) || isPlant(text) || readerOf(unfenced(text)) !== undefined)
    return undefined;
  const line = unfinishedLine(unfenced(text));
  return line === undefined || unfinishedLine(unfenced(old)) !== undefined ? undefined : line;
}

/**
 * What SQL says that has no place in the drawing which is made of it, and how often: `['CHECK', 2]`. Nothing for any
 * other text, and for one that cannot be read.
 */
export function leftOutOf(text: string): readonly (readonly [string, number])[] {
  if (!tellsTables(text)) return [];
  try {
    return [...leftOutOfSql(unfenced(text))];
  } catch {
    return [];
  }
}

/** The things that a text tells. */
export function writtenThings(text: string, home: Home): Thing[] {
  const things = toldBy(text, home);
  if (things.length === 0) throw new DiagramError('the text has nothing to draw in it');
  return things;
}

export type FromTextOptions = {
  /** The name of the page. */
  name?: string | undefined;
  /** How wide a text is. Left out, it is guessed, as on a server. */
  measure?: Measure | undefined;
};
/**
 * A diagram from a text: a flowchart, state, class, entity relationship or sequence diagram, a mind map, a Gantt chart or a C4 diagram of Mermaid, a diagram of PlantUML, `CREATE TABLE` of SQL, a table with commas (CSV), or a list with steps or arrows (`a -> b`).
 * Throws a `DiagramError` with the line that cannot be read.
 */
export function diagramFromText(text: string, options: FromTextOptions = {}): Diagram {
  const page = newPage(options.name ?? 'Page-1');
  const things = writtenThings(text, {
    layer: page.things[0]?.id ?? NO_THING,
    route: 'around',
    measure: options.measure,
  });
  return { pages: [{ ...page, things: [...page.things, ...things] }], kept: undefined };
}
