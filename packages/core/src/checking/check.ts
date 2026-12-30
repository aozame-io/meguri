/**
 * Looks a drawing over for whoever cannot see it, as an AI that writes the file: what is wrong in it, and what will not
 * look right. Each finding says which thing it is about, by the id that is in the file.
 */
import { NO_THING } from '../brands';
import { grow, holdsBox, overlaps, type Box } from '../canvas/geometry';
import { problemsIn } from '../database/checks';
import { databaseOf } from '../database/tables';
import { GIVE, standing } from '../draw/crossing';
import { faultsIn } from '../draw/legible';
import { sceneOf, type Scene } from '../draw/scene';
import { guessed, measureOn } from '../draw/text';
import { heightOf } from '../draw/textLines';
import { linesInRoom, roomIn } from '../draw/textRoom';
import { linesMet } from '../draw/ways';
import type { DynamoProblem } from '../dynamo/checks';
import { hasDynamo } from '../dynamo/known';
import { dynamoHere } from '../dynamo/later';
import { DiagramError } from '../file/error';
import { readDiagram } from '../file/open';
import { isOwn, parseJson, readOwn } from '../file/ownRead';
import { askedBy } from '../file/values';
import { isArrow } from '../lines/arrows';
import { LOOK, plain, TEXT_LOOK, type Diagram, type Page } from '../model';
import { looseOn } from '../play/loose';
import { isKnownForm } from '../shapes/forms';
import { textBox, type Placed } from '../shapes/place';

export type Finding = {
  /** `error`: it is lost, or not what was meant. `look`: it is drawn, and may be hard to read. */
  readonly level: 'error' | 'look';
  /** The name of the page. Missing for what is about the whole file. */
  readonly page?: string | undefined;
  /** The ids of what it is about. */
  readonly ids: readonly string[];
  readonly text: string;
};
export type Checked = {
  /** Missing where the file cannot be read. */
  readonly diagram: Diagram | undefined;
  readonly findings: readonly Finding[];
};

const isParts = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const WORDS = new Set(['label', 'title', 'value', 'caption']);
/** Where a name belongs that was written into the wrong place, or else all that are known there. */
function hintFor(name: string, known: ReadonlySet<string>): string {
  const homes = Object.entries({ look: LOOK, textLook: TEXT_LOOK });
  const home = homes.find(([at, names]) => known.has(at) && name in names)?.[0];
  if (home !== undefined) return `Write it into “${home}”: { "${home}": { "${name}": … } }`;
  if (WORDS.has(name) && known.has('text')) return 'The words of it are its “text”';
  return `Known are ${[...known].join(', ')}`;
}
/** Names that nothing reads: written wrong, or of something else. */
function strangeNames(file: unknown): Finding[] {
  const asked = askedBy(() => {
    readOwn(file);
  });
  const visit = (value: unknown, at: string): Finding[] => {
    if (Array.isArray(value))
      return value.flatMap((one: unknown, i) => visit(one, `${at}[${String(i)}]`));
    if (!isParts(value)) return [];
    const known = asked.get(at);
    const id = typeof value['id'] === 'string' ? [value['id']] : [];
    return Object.entries(value).flatMap(([name, one]): Finding[] => {
      if (known?.has(name) === false)
        return [
          {
            level: 'error',
            ids: id,
            text: `${at === '' ? 'the file' : at}: “${name}” is not known and will be lost. ${hintFor(name, known)}`,
          },
        ];
      return visit(one, at === '' ? name : `${at}.${name}`);
    });
  };
  return visit(file, '');
}

/** Ids that are not there, or there twice. */
function strangeIds(file: unknown): Finding[] {
  const pages: readonly unknown[] =
    isParts(file) && Array.isArray(file['pages']) ? file['pages'] : [];
  return pages.flatMap((page) => {
    if (!isParts(page) || !Array.isArray(page['things'])) return [];
    const things = page['things'].filter((one: unknown) => isParts(one));
    const ids = things.flatMap(({ id }) => (typeof id === 'string' ? [id] : []));
    const twice = new Set(ids.filter((id, i) => ids.indexOf(id) !== i));
    const name = typeof page['name'] === 'string' ? page['name'] : undefined;
    return [...twice].map((id) => ({
      level: 'error' as const,
      page: name,
      ids: [id],
      text: 'more than one thing has this id: all but the first get another one',
    }));
  });
}

/** Pages that a shape shows and the file does not have. */
function strangePages(file: unknown): Finding[] {
  const list: readonly unknown[] =
    isParts(file) && Array.isArray(file['pages']) ? file['pages'] : [];
  const pages = list.filter((page) => isParts(page));
  const known = new Set(pages.map(({ id }) => id));
  return pages.flatMap(({ name, things }) => {
    const all: readonly unknown[] = Array.isArray(things) ? things : [];
    return all.flatMap((one): Finding[] => {
      if (!isParts(one) || typeof one['shows'] !== 'string' || known.has(one['shows'])) return [];
      return [
        {
          level: 'error',
          page: typeof name === 'string' ? name : undefined,
          ids: typeof one['id'] === 'string' ? [one['id']] : [],
          text: `it shows the page “${one['shows']}”, which is not in the file. “shows” is the id of a page`,
        },
      ];
    });
  });
}

type Say = (level: Finding['level'], ids: readonly string[], text: string) => void;
const quoted = (id: string): string => `“${id}”`;

function checkJoins({ things }: Page, say: Say): void {
  const byId = new Map(things.map((thing) => [thing.id, thing]));
  things.forEach((thing) => {
    const { id, parent } = thing;
    if (parent !== undefined && !byId.has(parent))
      say('error', [id], `its parent ${quoted(parent)} is not on this page`);
    if (thing.kind === 'shape') {
      if (thing.way === undefined && !isKnownForm(thing.shape))
        say('error', [id], `there is no shape ${quoted(thing.shape)}: it is drawn as a rectangle`);
      return;
    }
    if (thing.kind !== 'line') return;
    (['from', 'to'] as const).forEach((name) => {
      const end = thing[name];
      if (end.thing !== undefined && !byId.has(end.thing))
        say('error', [id], `it goes ${name} ${quoted(end.thing)}, which is not on this page`);
      if (end.thing === undefined && end.point === undefined)
        say('error', [id], `it has neither a thing nor a point where it goes ${name}`);
    });
    [thing.start, thing.end].forEach(({ head }) => {
      if (!isArrow(head)) say('error', [id], `there is no arrowhead ${quoted(head)}`);
    });
  });
}

const round = (box: Box): string =>
  [box.x, box.y, box.width, box.height].map((value) => String(Math.round(value))).join(',');

function checkPlaces(scene: Scene, say: Say): void {
  const seen = standing(scene.placed.values());
  const outerOf = ({ shape }: Placed): Placed | undefined =>
    scene.placed.get(shape.parent ?? NO_THING);
  seen.forEach((one, i) => {
    seen.slice(i + 1).forEach((other) => {
      if (one.shape.parent !== other.shape.parent && outerOf(one) !== outerOf(other)) return;
      const [a, b] = [one, other].map(({ box }) => grow(box, -GIVE));
      if (a === undefined || b === undefined || !overlaps(a, b)) return;
      // One that lies whole on another is mostly meant: a sign on a card
      if (holdsBox(one.box, other.box) || holdsBox(other.box, one.box)) return;
      say(
        'look',
        [one.shape.id, other.shape.id],
        `they lie on each other (${round(one.box)} and ${round(other.box)})`,
      );
    });
    const outer = outerOf(one);
    if (outer === undefined || outer.shape.shape === 'group' || outer.rotation !== 0) return;
    if (!holdsBox(grow(outer.box, GIVE), one.box))
      say('look', [one.shape.id], `it reaches out of ${quoted(outer.shape.id)}, which it lies in`);
  });
}

function checkTexts(scene: Scene, say: Say): void {
  const measure = measureOn(scene.page, guessed);
  scene.placed.forEach((placed) => {
    const { shape } = placed;
    const { textLook: look, text } = shape;
    const isBeside = look.beside.x !== 0 || look.beside.y !== 0;
    if (text.length === 0 || isBeside || shape.placed !== undefined || look.unseen === true) return;
    if (look.long !== undefined || shape.shape === 'text') return;
    const room = roomIn(look, textBox(placed));
    const { lines } = linesInRoom({ text, look }, room, measure);
    const [wide, high] = [Math.max(0, ...lines.map(({ width }) => width)), heightOf(lines)];
    if (wide <= room.width * 1.1 + GIVE && high <= room.height + look.size / 2) return;
    say(
      'look',
      [shape.id],
      `its text “${plain(text).slice(0, 30)}” needs about ${String(Math.ceil(wide))} × ${String(Math.ceil(high))}, and there is room for ${String(Math.floor(room.width))} × ${String(Math.floor(room.height))}`,
    );
  });
}

const DATABASE: Readonly<Record<ReturnType<typeof problemsIn>[number]['kind'], string>> = {
  sameTable: 'another table has this name',
  sameColumn: 'another column of the table has this name',
  noName: 'it has no name',
  noKey: 'the table has no primary key',
  noType: 'the column has no type',
  noReference: 'the column is a foreign key, and no line says of what',
  noColumns: 'the table has no columns',
  otherType: 'the column has another type than the one it refers to',
  crowd: 'many to many needs a table in between',
};

const DYNAMO: Readonly<Record<DynamoProblem['kind'], string>> = {
  unread: 'this row of the design for DynamoDB cannot be read',
  badName:
    'DynamoDB takes 3 to 255 letters, digits, “_”, “-” and “.” as the name of a table or an index',
  sameName: 'another one has this name',
  noKey: 'the table has no row for its key, such as “key: PK, SK”',
  keyParts:
    'a key has one partition key and up to one sort key, and in a global index up to four of each. A local index needs a sort key',
  tooMany: 'a table has up to 20 global indexes, unless AWS allows more, and up to 5 local ones',
  localKey: 'a local index has the partition key of its table, and that table needs a sort key',
  keyType: 'a key can only be a text (S), a number (N) or bytes (B)',
  noTable: 'no table has this item. With several tables its title says which: “Order in Shop”',
  noKeyValue: 'the item has no value for this key of its table',
  sameKey: 'both have the same key, so that one writes over the other',
  onePartition:
    'all items of this kind have the same partition key, which takes only so many requests in a second',
  noItem: 'there is no item with this name',
  noField: 'the item has no such attribute',
  scan: 'no key and no index finds this: DynamoDB would read the whole table',
  numberInText:
    'this number stands in a text key and is read in order: write it with zeros before it, or 10 comes before 9',
  filter: 'the keys do not say this, so DynamoDB reads more than it gives back',
  others: 'items of another kind are read with it',
  order: 'the index does not have them in this order',
  partial: 'the index does not have all attributes, so each item has to be read again',
};
function checkDesign(page: Page, say: Say): void {
  const dynamo = hasDynamo(page) ? dynamoHere() : undefined;
  dynamo?.dynamoProblemsIn(dynamo.designIn(page)).forEach(({ kind, id, names }) => {
    say('look', [id], `${names.join(', ')}: ${DYNAMO[kind]}`);
  });
}

/** What is to be said about a drawing that could be read. */
export function findingsIn(diagram: Diagram): readonly Finding[] {
  const inPages = diagram.pages.flatMap((page) => {
    const found: Finding[] = [];
    const say: Say = (level, ids, text) => {
      found.push({ level, page: page.name, ids, text });
    };
    checkJoins(page, say);
    const scene = sceneOf(page, { measure: measureOn(page, guessed), live: false });
    checkPlaces(scene, say);
    [...faultsIn(scene), ...linesMet([...scene.lines.values()])].forEach(({ ids, text }) =>
      say('look', ids, text),
    );
    checkTexts(scene, say);
    checkDesign(page, say);
    looseOn(scene).unreached.forEach((id) => {
      say('look', [id], 'no line leads to this screen from the first one');
    });
    return found;
  });
  const inTables = problemsIn(databaseOf(diagram)).map(({ kind, id, names }): Finding => ({
    level: 'look',
    ids: [id],
    text: `${names.join('.')}: ${DATABASE[kind]}`,
  }));
  return [...inPages, ...inTables];
}

/** Reads the text of a file, and tells what is wrong with it. */
export async function checkFile(text: string, name = ''): Promise<Checked> {
  try {
    const diagram = await readDiagram(text, { name });
    const file = isOwn(text) && diagram.format === 'json' ? parseJson(text) : undefined;
    const strange =
      file === undefined ? [] : [...strangeNames(file), ...strangeIds(file), ...strangePages(file)];
    return { diagram, findings: [...strange, ...findingsIn(diagram)] };
  } catch (error) {
    if (!(error instanceof DiagramError)) throw error;
    const cause = error.cause instanceof Error ? `: ${error.cause.message}` : '';
    const at = error.line === undefined ? '' : ` (line ${String(error.line)})`;
    return {
      diagram: undefined,
      findings: [{ level: 'error', ids: [], text: `${error.message}${cause}${at}` }],
    };
  }
}
