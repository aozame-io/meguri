import type { Box, Point } from '../canvas/geometry';
/**
 * Writes a drawing in the form of our own: JSON with a line for each thing, so that a version control system shows what
 * changed. Only what is not as usual is written, which keeps the lines short.
 */
import { nameFor } from '../id';
import type { Kit } from '../kit';
import {
  LOOK,
  NO_ARROW,
  TEXT_LOOK,
  type Arrow,
  type Diagram,
  type End,
  type Page,
  type RichText,
  type Thing,
} from '../model';
import type { Paint } from '../paint';
import { chartAs } from './charts';
import { commentAs } from './comments';
import { meansAs } from './components';
import { kitAs } from './kits';
import { TYPE, VERSION } from './ownRead';
import { ruleAs } from './rules';
import { styledAs, stylesAs } from './styles';
import { wayAs } from './ways';
import { elementsOf, writeXml, type XmlElement } from './xml';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What differs from the usual, or nothing when nothing does. `null` stands for none where there usually is one. */
function changed(now: object, usual: object): Record<string, unknown> | undefined {
  const before = new Map<string, unknown>(Object.entries(usual));
  const found = Object.entries(now)
    .filter(([name, value]) => !same(value, before.get(name)))
    .map(([name, value]: [string, unknown]): [string, unknown] => [name, value ?? null]);
  return found.length === 0 ? undefined : Object.fromEntries<unknown>(found);
}
const pair = ({ x, y }: Point): number[] => [x, y];
const pairMaybe = (point: Point | undefined): number[] | undefined =>
  point === undefined ? undefined : pair(point);
const four = ({ x, y, width, height }: Box): number[] => [x, y, width, height];
/** Left out when it is not set. */
const set = (value: boolean): true | undefined => (value ? true : undefined);
const some = <T>(value: readonly T[]): readonly T[] | undefined =>
  value.length === 0 ? undefined : value;

function textAs(text: RichText): unknown {
  const [only] = text;
  if (only === undefined) return undefined;
  return text.length === 1 && only.text !== '' && same(only, { text: only.text })
    ? only.text
    : text;
}
const endAs = ({ thing, at, point }: End): unknown => ({
  thing,
  at: pairMaybe(at),
  point: pairMaybe(point),
});
const arrowAs = (arrow: Arrow): unknown => changed(arrow, NO_ARROW);

const paintAs = (paint: Paint, pictures: Pictures): Paint =>
  paint.image === undefined ? paint : { ...paint, image: pictures.nameOf(paint.image) };
function thingAs(thing: Thing, pictures: Pictures): unknown {
  const { kind, id, parent, text, hidden, locked, kept } = thing;
  const drawio = kept === undefined ? undefined : writeXml(kept.around ?? kept.cell);
  const common = {
    text: textAs(text),
    hidden: set(hidden),
    locked: set(locked),
    copyOf: thing.copyOf,
    role: thing.role,
    asks: thing.asks,
    told: thing.told,
    means: thing.means && meansAs(thing.means),
    styled: styledAs(thing.styled),
    darks: thing.darks,
    enters: thing.enters,
    unruled: set(thing.unruled === true),
    name: thing.name,
    link: thing.link,
    tooltip: thing.tooltip,
    tags: thing.tags,
    data: some((thing.data ?? []).map(({ name, value }) => [name, value])),
    placeholders: set(thing.placeholders === true),
  };
  if (kind === 'layer') return { kind, id, parent, ...common, drawio };
  const { beside } = thing.textLook;
  const textLook = changed(
    { ...thing.textLook, beside: pair(beside) },
    { ...TEXT_LOOK, beside: pair(TEXT_LOOK.beside) },
  );
  const { paints, border } = thing.look;
  const look = {
    ...thing.look,
    ...(paints && {
      paints: paints.map((paint) => paintAs(paint, pictures)),
    }),
    ...(border?.paints && {
      border: { ...border, paints: border.paints.map((paint) => paintAs(paint, pictures)) },
    }),
  };
  const looks = { look: changed(look, LOOK), textLook, drawio };
  if (kind === 'line') {
    const { textAt, textBy } = thing;
    return {
      kind,
      id,
      parent,
      from: endAs(thing.from),
      to: endAs(thing.to),
      via: some(thing.via.map(pair)),
      route: thing.route === 'straight' ? undefined : thing.route,
      leans: thing.leans,
      apart: thing.apart,
      upright: thing.upright,
      curved: set(thing.curved),
      start: arrowAs(thing.start),
      end: arrowAs(thing.end),
      flow: thing.flow,
      jump: thing.jump,
      passage: thing.passage,
      trigger: thing.trigger,
      when: thing.when,
      body: thing.body,
      ...common,
      textAt: textAt.x === 0 && textAt.y === 0 ? undefined : pair(textAt),
      textBy: textBy.x === 0 && textBy.y === 0 ? undefined : pair(textBy),
      ...looks,
    };
  }
  return {
    kind,
    id,
    parent,
    shape: thing.way === undefined ? thing.shape : undefined,
    way: thing.way && wayAs(thing.way),
    component: thing.component,
    box: four(thing.box),
    ...common,
    rotation: thing.rotation === 0 ? undefined : thing.rotation,
    flipX: set(thing.flipX),
    flipY: set(thing.flipY),
    params: changed(thing.params, {}),
    image: thing.image === undefined ? undefined : pictures.nameOf(thing.image),
    film: thing.film && { ...thing.film, src: pictures.nameOf(thing.film.src) },
    fit: thing.fit,
    crop: thing.crop,
    tone: thing.tone,
    small: thing.small,
    container: set(thing.container),
    collapsed: set(thing.collapsed),
    foldable: set(thing.foldable),
    otherSize: thing.otherSize,
    placed: pairMaybe(thing.placed),
    stack: thing.stack,
    sizing: thing.sizing,
    span: thing.span,
    floats: set(thing.floats === true),
    mode: thing.mode,
    anchors: thing.anchors,
    ports: thing.ports?.map(pair),
    columns: thing.columns,
    rows: thing.rows,
    squares: thing.squares,
    clips: set(thing.clips === true),
    masks: set(thing.masks === true),
    scrolls: thing.scrolls,
    stays: set(thing.stays === true),
    section: set(thing.section === true),
    starts: set(thing.starts === true),
    exports: thing.exports,
    ready: set(thing.ready === true),
    note: thing.note,
    chart: chartAs(thing.chart),
    slot: thing.slot,
    deeds: some(thing.deeds ?? []),
    motion: thing.motion,
    ...looks,
  };
}

type Pictures = {
  readonly nameOf: (picture: string) => string;
  readonly all: () => [string, string][];
};
/** Each picture once, however often it is used. */
function pictureStore(): Pictures {
  const names = new Map<string, string>();
  const taken = new Set<string>();
  return {
    nameOf(picture) {
      const before = names.get(picture);
      if (before !== undefined) return before;
      let name = nameFor(picture);
      // oxlint-disable-next-line no-restricted-syntax -- goes on until a name is free
      while (taken.has(name)) name += '-';
      taken.add(name);
      names.set(picture, name);
      return name;
    },
    all: () => [...names].map(([picture, name]) => [name, picture]),
  };
}

const without = (element: XmlElement, name: string): XmlElement => ({
  ...element,
  children: elementsOf(element).filter((one) => one.name !== name),
});

/** The parts of an object with a line for each, some of them with lines inside. */
const lines = (parts: readonly (string | undefined)[], indent: string): string =>
  `{\n${parts
    .filter((part) => part !== undefined)
    .map((part) => `${indent}  ${part}`)
    .join(',\n')}\n${indent}}`;
const part = (name: string, value: unknown): string | undefined =>
  value === undefined ? undefined : `${JSON.stringify(name)}: ${JSON.stringify(value)}`;

const backdropAs = ({ backdrop }: Page, pictures: Pictures): unknown =>
  backdrop !== undefined && 'image' in backdrop
    ? { ...backdrop, image: pictures.nameOf(backdrop.image) }
    : backdrop;
function pageAs(page: Page, pictures: Pictures): string {
  const { kept } = page;
  const drawio =
    kept === undefined
      ? undefined
      : writeXml({ ...kept.page, children: [without(kept.model, 'root')] });
  const comments = (page.comments ?? []).map((one) => `        ${JSON.stringify(commentAs(one))}`);
  const things = page.things.map((thing) => `        ${JSON.stringify(thingAs(thing, pictures))}`);
  return lines(
    [
      part('id', page.id),
      part('name', page.name),
      part('folder', page.folder),
      part('grid', page.grid ? undefined : false),
      part('gridSize', page.gridSize === 10 ? undefined : page.gridSize),
      part('background', page.background),
      part('slide', page.slide),
      part('notes', page.notes),
      part('guides', page.guides),
      part('measures', page.measures),
      part('paper', page.paper),
      part('backdrop', backdropAs(page, pictures)),
      part('math', page.math === true ? true : undefined),
      part('rules', page.rules?.map(ruleAs)),
      part('drawio', drawio),
      `"things": [\n${things.join(',\n')}\n      ]`,
      comments.length === 0 ? undefined : `"comments": [\n${comments.join(',\n')}\n      ]`,
    ],
    '    ',
  );
}

function kitLines(kit: Kit, pictures: Pictures): string {
  const { id, name, styles, things } = kitAs(kit, (thing) => thingAs(thing, pictures));
  const rows = things.map((thing) => `        ${JSON.stringify(thing)}`);
  return lines(
    [
      part('id', id),
      part('name', name),
      part('styles', styles),
      rows.length === 0 ? undefined : `"things": [\n${rows.join(',\n')}\n      ]`,
    ],
    '    ',
  );
}

/** The pictures as they are, for where there is no list of them. */
const PLAIN: Pictures = { nameOf: (picture) => picture, all: () => [] };
/** A thing, and a page, as they are read back by `readThing` and `readPage`. */
export function thingValue(thing: Thing): unknown {
  const text = JSON.stringify(thingAs(thing, PLAIN));
  return JSON.parse(text);
}
export const pageValue = (page: Page): unknown => JSON.parse(pageAs(page, PLAIN));

/** The drawing as the text of a file of our own form. */
export function writeOwn(diagram: Diagram): string {
  const pictures = pictureStore();
  const pages = diagram.pages.map((page) => pageAs(page, pictures));
  const kits = (diagram.kits ?? []).map((kit) => kitLines(kit, pictures));
  const all = pictures.all().map(([name, picture]) => part(name, picture));
  return `${lines(
    [
      part('type', TYPE),
      part('version', VERSION),
      part(
        'drawio',
        diagram.kept === undefined ? undefined : writeXml(without(diagram.kept, 'diagram')),
      ),
      part('styles', stylesAs(diagram.styles)),
      kits.length === 0 ? undefined : `"kits": [${kits.join(', ')}]`,
      `"pages": [${pages.join(', ')}]`,
      all.length === 0 ? undefined : `"pictures": ${lines(all, '  ')}`,
    ],
    '',
  )}\n`;
}
