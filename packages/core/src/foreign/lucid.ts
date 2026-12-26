/** Opens the table that Lucidchart saves of a document (“Export”, “CSV of shape data”). It has no places: all is laid out here. */
import { newPage, type Diagram, type Page } from '../model';
import { readCsv, type Row } from '../written/csvText';
import type { SketchEdge, SketchGroup, SketchNode } from '../written/sketch';
import { thingsOf } from '../written/things';

/** The column names are written with and without capitals. */
export const isLucid = (text: string): boolean =>
  /^\uFEFF?"?id"?,"?name"?,"?shape library"?,"?page id"?,/iu.test(text);

const FORMS: Readonly<Record<string, string>> = {
  decision: 'rhombus',
  terminator: 'terminator',
  document: 'document',
  'multiple documents': 'multiDocument',
  preparation: 'hexagon',
  'data (i/o)': 'parallelogram',
  data: 'parallelogram',
  database: 'cylinder',
  'predefined process': 'process',
  'manual input': 'manualInput',
  'manual operation': 'manualOperation',
  'internal storage': 'internalStorage',
  'stored data': 'dataStorage',
  'off-page link': 'offPageConnector',
  delay: 'delay',
  connector: 'ellipse',
  circle: 'ellipse',
  ellipse: 'ellipse',
  or: 'orEllipse',
  'summing junction': 'sumEllipse',
  display: 'display',
  note: 'note',
  cloud: 'cloud',
  user: 'person',
  actor: 'person',
};
const HEADS: Readonly<Record<string, string>> = {
  arrow: 'block',
  'open arrow': 'open',
  'hollow arrow': 'block',
};
/** Those that hold others, also when nothing is in them. */
const HOLDS = /swim\s?lane|container|^group$/iu;

const lower = (row: Row): Row =>
  new Map([...row].map(([name, value]) => [name.replace('\uFEFF', '').toLowerCase(), value]));
const textOf = (row: Row): string =>
  [...row]
    .filter(([name, value]) => name.startsWith('text area') && value !== '')
    .map(([, value]) => value)
    .join('\n');
/** `2:1` is a lane of the swim lane 2. Of several around each other, the first is the innermost. */
const homeOf = (row: Row): string | undefined =>
  /^[^:|,;]+/u.exec(row.get('contained by') ?? '')?.[0]?.trim();

const isNamed = (row: Row, name: string): boolean => row.get('name')?.toLowerCase() === name;
const isLine = (row: Row): boolean => isNamed(row, 'line');
const idOf = (row: Row): string => row.get('id') ?? '';

function pageOf(rows: readonly Row[], name: string): Page {
  const page = newPage(name);
  const things = rows.filter((row) => !isLine(row));
  const homes = new Map(things.map((row) => [idOf(row), homeOf(row)]));
  const held = new Set(homes.values());
  /** The group around it. One that lies in itself, by whatever way, is in none. */
  const groupOf = (id: string): string | undefined => {
    const home = homes.get(id);
    const isRound = (at: string | undefined, left: number): boolean =>
      at !== undefined && (at === id || left === 0 || isRound(homes.get(at), left - 1));
    return home === undefined || !homes.has(home) || isRound(home, 50) ? undefined : home;
  };
  const isGroup = (row: Row): boolean => held.has(idOf(row)) || HOLDS.test(row.get('name') ?? '');
  const groups = things.filter(isGroup).map((row): SketchGroup => {
    const id = idOf(row);
    return { id, label: textOf(row), group: groupOf(id) };
  });
  const nodes = things
    .filter((row) => !isGroup(row))
    .map((row): SketchNode => {
      const id = idOf(row);
      const form = FORMS[row.get('name')?.toLowerCase() ?? ''] ?? 'rectangle';
      return { id, label: textOf(row), shape: form, group: groupOf(id) };
    });
  const known = new Set(homes.keys());
  const edges = rows.filter(isLine).flatMap((row): SketchEdge[] => {
    const [from, to] = [row.get('line source') ?? '', row.get('line destination') ?? ''];
    const head = (side: string): string =>
      HEADS[row.get(`${side} arrow`)?.toLowerCase() ?? ''] ?? 'none';
    return known.has(from) && known.has(to)
      ? [{ from, to, label: textOf(row), start: head('source'), end: head('destination') }]
      : [];
  });
  const home = { layer: page.things[0]?.id ?? '', route: 'around' } as const;
  const drawn = thingsOf({ nodes, groups, edges, direction: 'down' }, home);
  return { ...page, things: [...page.things, ...drawn] };
}

export function readLucid(text: string): Diagram {
  const rows = readCsv(text).rows.map(lower);
  const pages = rows.filter((row) => isNamed(row, 'page'));
  const others = rows.filter((row) => !isNamed(row, 'page') && !isNamed(row, 'document'));
  const made = pages.map((page, i) =>
    pageOf(
      others.filter((row) => row.get('page id') === page.get('id')),
      textOf(page) || `Page-${String(i + 1)}`,
    ),
  );
  return { pages: made.length === 0 ? [pageOf(others, 'Page-1')] : made, kept: undefined };
}
