/** A design for DynamoDB as a text: a title for each card, and its rows below it, set in by two spaces. */
import { sure, ThingId } from '../brands';
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import type { Keyed } from '../written/keys';
import type { Scope, Scribed } from '../written/scribe';
import { drafting, type SketchLook } from '../written/sketch';
import { thingsOf, type Home } from '../written/things';
import { cardsIn, MEANT } from './cards';
import { designOf, type Card, type CardKind } from './design';
import { answersTo } from './plan';

const HEADER = 'dynamodb';
const READS = 'Access patterns';
type Said = { readonly kind: CardKind; readonly text: string; readonly rows: readonly string[] };

const TITLE = /^(?<kind>table|item|reads)\b\s*(?<text>.*)$/iu;
const isKind = (word = ''): word is CardKind => ['table', 'item', 'reads'].includes(word);
/** Throws a `DiagramError` with the first line that is neither a title nor a row. */
function saidIn(text: string): Said[] {
  const cards: { kind: CardKind; text: string; rows: string[] }[] = [];
  text.split(/\r?\n/u).forEach((line, i) => {
    const said = line.trim();
    if (said === '' || (cards.length === 0 && said.toLowerCase() === HEADER)) return;
    if (/^\s/u.test(line)) {
      const card = cards.at(-1);
      if (card === undefined)
        throw new DiagramError('a row before the first title', { line: i + 1 });
      card.rows.push(said.replaceAll(/\s+/gu, ' '));
      return;
    }
    const found = TITLE.exec(said)?.groups;
    const kind = found?.['kind']?.toLowerCase();
    const title = found?.['text'] ?? '';
    if (!isKind(kind) || (title === '' && kind !== 'reads'))
      throw new DiagramError('it begins with none of table, item and reads', { line: i + 1 });
    cards.push({ kind, text: title === '' ? READS : title.replaceAll(/\s+/gu, ' '), rows: [] });
  });
  return cards;
}
const writtenBy = (cards: readonly Said[]): string =>
  `${[
    HEADER,
    ...cards.map(({ kind, text, rows }) =>
      [`${kind} ${text}`, ...rows.map((row) => `  ${row}`)].join('\n'),
    ),
  ].join('\n\n')}\n`;

const LOOKS: Readonly<Record<CardKind, SketchLook>> = {
  reads: { fill: '#d6e8fb', stroke: '#1f5fbf' },
  table: { fill: '#e6defa', stroke: '#6b3fc4' },
  item: { fill: '#d8f0dc', stroke: '#1e7a3c' },
};
/** The room for the lines from what is read to the keys, and for what stands on them. */
const BETWEEN = 220;
const CLOSER = 140;
/** What a row is called in the text, whatever else it says. */
const rowName = (row: string): string => (/^[^:=]*/u.exec(row)?.[0] ?? row).trim();

const idOf = (at: number): ThingId => sure(ThingId, `card ${String(at)}`);
/** The cards of a text: what is read on the left, the keys that lead to it, and the items on the right. */
export function designThings(text: string, home: Home): Thing[] {
  const cards = saidIn(text);
  const design = designOf(
    cards.map(({ kind, text: title, rows }, i): Card => ({
      kind,
      text: title,
      id: idOf(i),
      rows: rows.map((row, at) => ({ id: sure(ThingId, `${idOf(i)} ${String(at)}`), text: row })),
    })),
  );
  const draft = drafting();
  draft.turn('right');
  const names = new Map<string, CardKind>();
  const nameOf = cards.map(({ kind, text: title }, i) => {
    const plain = `${kind} ${title}`;
    const name = names.has(plain) ? `${plain} ${String(i)}` : plain;
    names.set(name, kind);
    return name;
  });
  cards.forEach(({ kind, text: title, rows }, i) => {
    const name = nameOf[i] ?? '';
    draft.node(name, {
      label: title,
      shape: 'swimlane',
      areColumns: true,
      rows: rows.length === 0 ? [] : [rows],
      rowNames: rows.map((row) => `${name}/${rowName(row)}`),
      look: LOOKS[kind],
    });
  });
  // They only say what stands beside what: the lines that are seen are made by what the cards say
  const beside = (from: string | undefined, to: string | undefined): void => {
    if (from === undefined || to === undefined) return;
    draft.edges.push({ from, to, label: '', start: 'none', end: 'none', hidden: true });
  };
  const at = (id: ThingId): string | undefined => nameOf[cards.findIndex((_, i) => idOf(i) === id)];
  const [firstTable] = design.tables;
  cards.forEach(({ kind }, i) => {
    if (kind !== 'reads') return;
    const ids = new Set(
      answersTo(design).flatMap(({ read, table }) =>
        read.id.startsWith(`${idOf(i)} `) && table !== undefined ? [table.id] : [],
      ),
    );
    if (ids.size === 0 && firstTable !== undefined) ids.add(firstTable.id);
    ids.forEach((id) => {
      beside(nameOf[i], at(id));
    });
  });
  design.items.forEach(({ id, table = firstTable }) => {
    beside(table && at(table.id), at(id));
  });
  const kinds = new Map<ThingId, CardKind>();
  const name = (id: ThingId, key: string): void => {
    const kind = names.get(key);
    if (kind !== undefined) kinds.set(id, kind);
    home.name?.(id, key);
  };
  const meant = (thing: Thing): Thing => {
    const kind = kinds.get(thing.id);
    if (kind === undefined || thing.kind !== 'shape') return thing;
    // No lines lead from the keys to the items
    const box = kind === 'item' ? { ...thing.box, x: thing.box.x - CLOSER } : thing.box;
    return { ...thing, box, means: { as: MEANT[kind] } };
  };
  return thingsOf({ ...draft.finish(), between: BETWEEN }, { ...home, name }).map(meant);
}

const cardsSaid = (cards: readonly Card[]): Said[] =>
  cards.map(({ kind, text, rows }) => ({
    kind,
    text: text === '' ? '?' : text,
    rows: rows.flatMap((row) => (row.text === '' ? [] : [row.text])),
  }));
/** The text of the cards on a page, in the order that they are drawn in. */
const designText = (cards: readonly Card[]): string => writtenBy(cardsSaid(cards));

/** The design in the scope, in the text that it was made of. That one stays as it is written when it says the same. */
export function scribedDesign(
  text: string,
  { things }: Scope,
  _: Keyed,
  read: (text: string) => Keyed | undefined,
): Scribed | undefined {
  const cards = cardsIn({ things });
  const isSame = writtenBy(saidIn(text)) === designText(cards);
  const next = isSame ? text : designText(cards);
  const told = read(next);
  if (told === undefined) return undefined;
  // Both have the same cards with the same rows, one after the other
  const found = cardsIn(told);
  const keyOf = new Map(told.things.map(({ id, told: own }) => [id, own?.key]));
  const pairs = [
    ...cards.map((card, i) => [card.id, found[i]?.id] as const),
    ...cards.flatMap((card, i) =>
      card.rows
        .filter((row) => row.text !== '')
        .map((row, at) => [row.id, found[i]?.rows[at]?.id] as const),
    ),
  ];
  const keys = pairs.flatMap(([id, other]): [string, string][] => {
    const key = other && keyOf.get(other);
    return key === undefined ? [] : [[id, key]];
  });
  return { text: next, keys: new Map(keys) };
}
