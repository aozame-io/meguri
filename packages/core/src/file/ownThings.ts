/** One thing as it stands in a file of our own. */
import type { Box, Point } from '../canvas/geometry';
import {
  LOOK,
  NO_ARROW,
  TEXT_LOOK,
  type Arrow,
  type End,
  type RichText,
  type Thing,
} from '../model';
import type { Paint } from '../paint';
import { chartAs } from './charts';
import { meansAs } from './components';
import { styledAs } from './styles';
import { wayAs } from './ways';
import { writeXml } from './xml';

export type Pictures = {
  readonly nameOf: (picture: string) => string;
  readonly all: () => [string, string][];
};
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
export function thingAs(thing: Thing, pictures: Pictures): unknown {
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
    number: thing.number,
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
      shifts: thing.shifts,
      upright: thing.upright,
      follows: thing.follows,
      ties: thing.ties,
      lanes: thing.lanes,
      motion: thing.motion,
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
    shows: thing.shows,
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
    ordering: thing.ordering,
    mind: set(thing.mind === true),
    sizing: thing.sizing,
    span: thing.span,
    floats: set(thing.floats === true),
    repeats: thing.repeats,
    tilt: thing.tilt,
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
