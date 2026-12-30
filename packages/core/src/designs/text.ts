/** A design as a text: a title for each card, and its rows below it, set in by two spaces. */
import { sure, ThingId } from '../brands';
import { DiagramError } from '../file/error';
import type { Thing } from '../model';
import type { Keyed } from '../written/keys';
import type { Scope, Scribed } from '../written/scribe';
import { drafting } from '../written/sketch';
import { thingsOf, type Home } from '../written/things';
import { cardsIn } from './cards';
import type { Card, Speech } from './speech';

type Said = { readonly kind: string; readonly text: string; readonly rows: readonly string[] };

const TITLE = /^(?<kind>[a-z]+)\b\s*(?<text>.*)$/iu;
/** Throws a `DiagramError` with the first line that is neither a title nor a row. */
function saidIn(text: string, { header, meant, titles }: Speech): Said[] {
  const cards: { kind: string; text: string; rows: string[] }[] = [];
  text.split(/\r?\n/u).forEach((line, i) => {
    const said = line.trim();
    if (said === '' || (cards.length === 0 && said.toLowerCase() === header)) return;
    if (/^\s/u.test(line)) {
      const card = cards.at(-1);
      if (card === undefined)
        throw new DiagramError('a row before the first title', { line: i + 1 });
      card.rows.push(said.replaceAll(/\s+/gu, ' '));
      return;
    }
    const found = TITLE.exec(said)?.groups;
    const kind = found?.['kind']?.toLowerCase() ?? '';
    const title = found?.['text']?.replaceAll(/\s+/gu, ' ') ?? '';
    const own = title === '' ? titles[kind] : title;
    if (!Object.hasOwn(meant, kind) || own === undefined)
      throw new DiagramError(`it begins with none of ${Object.keys(meant).join(', ')}`, {
        line: i + 1,
      });
    cards.push({ kind, text: own, rows: [] });
  });
  return cards;
}
const writtenBy = (cards: readonly Said[], { header }: Speech): string =>
  `${[
    header,
    ...cards.map(({ kind, text, rows }) =>
      [`${kind} ${text}`, ...rows.map((row) => `  ${row}`)].join('\n'),
    ),
  ].join('\n\n')}\n`;

/** The room for the lines from what is read to the keys, and for what stands on them. */
const BETWEEN = 220;
const CLOSER = 140;
/** What a row is called in the text, whatever else it says. */
const rowName = (row: string): string => (/^[^:=]*/u.exec(row)?.[0] ?? row).trim();

const idOf = (at: number): ThingId => sure(ThingId, `card ${String(at)}`);
/** The cards of a text: what is read on the left, the keys that lead to it, and the items on the right. */
export function designThings(text: string, home: Home, speech: Speech): Thing[] {
  const cards = saidIn(text, speech).map(({ kind, text: title, rows }, i): Card => ({
    kind,
    text: title,
    id: idOf(i),
    rows: rows.map((row, at) => ({ id: sure(ThingId, `${idOf(i)} ${String(at)}`), text: row })),
  }));
  const draft = drafting();
  draft.turn('right');
  const names = new Map<string, string>();
  const nameOf = cards.map(({ kind, text: title }, i) => {
    const plain = `${kind} ${title}`;
    const name = names.has(plain) ? `${plain} ${String(i)}` : plain;
    names.set(name, kind);
    return name;
  });
  cards.forEach(({ kind, text: title, rows: own }, i) => {
    const rows = own.map((row) => row.text);
    const name = nameOf[i] ?? '';
    draft.node(name, {
      label: title,
      shape: 'swimlane',
      areColumns: true,
      rows: rows.length === 0 ? [] : [rows],
      rowNames: rows.map((row) => `${name}/${rowName(row)}`),
      look: speech.looks[kind],
    });
  });
  // They only say what stands beside what: the lines that are seen are made by what the cards say
  const at = (id: ThingId): string | undefined => nameOf[cards.findIndex((one) => one.id === id)];
  speech.beside(cards).forEach(([left, right]) => {
    const [from, to] = [at(left), at(right)];
    if (from === undefined || to === undefined) return;
    draft.edges.push({ from, to, label: '', start: 'none', end: 'none', hidden: true });
  });
  const kinds = new Map<ThingId, string>();
  const name = (id: ThingId, key: string): void => {
    const kind = names.get(key);
    if (kind !== undefined) kinds.set(id, kind);
    home.name?.(id, key);
  };
  const meant = (thing: Thing): Thing => {
    const kind = kinds.get(thing.id);
    if (kind === undefined || thing.kind !== 'shape') return thing;
    const box = kind === speech.close ? { ...thing.box, x: thing.box.x - CLOSER } : thing.box;
    const as = speech.meant[kind];
    return as === undefined ? thing : { ...thing, box, means: { as } };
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
const designText = (cards: readonly Card[], speech: Speech): string =>
  writtenBy(cardsSaid(cards), speech);

/** The design in the scope, in the text that it was made of. That one stays as it is written when it says the same. */
export function scribedDesign(
  text: string,
  { things }: Scope,
  _: Keyed,
  read: (text: string) => Keyed | undefined,
  speech: Speech,
): Scribed | undefined {
  const cards = cardsIn({ things }, speech);
  const isSame = writtenBy(saidIn(text, speech), speech) === designText(cards, speech);
  const next = isSame ? text : designText(cards, speech);
  const told = read(next);
  if (told === undefined) return undefined;
  // Both have the same cards with the same rows, one after the other
  const found = cardsIn(told, speech);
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
