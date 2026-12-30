import type { ThingId } from '../brands';
import { FILM_ADDRESS } from '../film';
/** Opens a drawing in the form of our own, which `ownWrite.ts` writes. */
import { isRaw } from '../loose';
import {
  LOOK,
  NO_ARROW,
  TEXT_LOOK,
  type Datum,
  type Diagram,
  type End,
  type Page,
  type Thing,
} from '../model';
import { isPicture } from '../picture';
import { LEANINGS } from '../routing';
import { nameOfWay } from '../shapes/wayForm';
import type { Direction } from '../written/sketch';
import { isDataName } from './about';
import { readBody } from './bodies';
import { readCells } from './cells';
import { readChart } from './charts';
import { readArranged } from './columns';
import { readComment } from './comments';
import { readAsks, readComponent, readMeans, readTold } from './components';
import { readLying } from './crops';
import { readGoesBy } from './darks';
import { readCheck, readTrigger } from './deeds';
import { readEntrance } from './entrances';
import { DiagramError } from './error';
import { readFilm } from './films';
import { readFonts } from './fonts';
import { freed } from './freed';
import { readMeasures } from './handover';
import { readJump } from './jumps';
import { readKits } from './kits';
import { readOpening } from './opening';
import { TYPE, VERSION } from './ownForm';
import { kept, keptPage, xml } from './ownKept';
import { arrow, flow, look, richText, textLook } from './ownLooks';
import { readFolder } from './pageFolder';
import { readGuides } from './pageGuides';
import { readPassage } from './passages';
import { placed } from './placing';
import {
  readSize,
  shortScreens,
  wholeThing,
  withLineIds,
  withNamesAbove,
  type Unplaced,
} from './rough';
import { readApart, readTied } from './routes';
import { readRule } from './rules';
import { readBackdrop, readPaper } from './sheets';
import { readNotes, readSlide } from './slides';
import { onLayer, soundPage } from './sound';
import { readStyles } from './styles';
import {
  type Read,
  box,
  color,
  flag,
  list,
  maybe,
  number,
  oneOf,
  pageId,
  partsOf,
  point,
  record,
  longString,
  string,
  thingId,
  wrong,
} from './values';
import { readWay } from './ways';

const end: Read<End> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    thing: get('thing', thingId, undefined),
    at: get('at', point, undefined),
    point: get('point', point, undefined),
  };
};
const size: Read<{ width: number; height: number }> = (value, at) => {
  const { need } = partsOf(value, at);
  return { width: need('width', number), height: need('height', number) };
};

const datum: Read<Datum> = (value, at) => {
  const [name = '', said, ...more] = list(string)(value, at);
  if (said === undefined || more.length > 0) throw wrong(at, 'a name and a value');
  if (!isDataName(name)) throw wrong(at, 'a name that data can have, and a value');
  return { name, value: said };
};
/** Each name once: in a `.drawio` file there is no place for a second. */
const data: Read<Datum[]> = (value, at) => {
  const found = list(datum)(value, at);
  if (new Set(found.map(({ name }) => name)).size < found.length)
    throw wrong(at, 'a list with each name once');
  return found;
};

type Pictures = Readonly<Record<string, string>>;
/** Only a picture that is in the file: an address would be fetched by whoever opens it. */
const picture: Read<string> = (value, at) => {
  const found = longString(value, at);
  if (!isPicture(found) && !FILM_ADDRESS.test(found))
    throw wrong(at, 'a picture as a data: address');
  return found;
};
/** Where no video can stand. */
const still =
  (image: Read<string | undefined>): Read<string | undefined> =>
  (value, at) => {
    const found = image(value, at);
    if (found !== undefined && !isPicture(found)) throw wrong(at, 'a picture');
    return found;
  };
const pictureOf =
  (pictures: Pictures): Read<string | undefined> =>
  (value, at) => {
    const name = string(value, at);
    if (!Object.hasOwn(pictures, name)) throw wrong(at, 'the name of one of the pictures');
    return pictures[name];
  };

/** With `unplaced`, a thing may be told in short, and a shape without a place is put in there. */
const thing =
  (image: Read<string | undefined>, unplaced?: Unplaced): Read<Thing> =>
  (told, at) => {
    const value = unplaced === undefined ? told : wholeThing(told);
    const { need, get } = partsOf(value, at);
    const kind = need('kind', oneOf('layer', 'shape', 'line'));
    const common = {
      id: need('id', thingId),
      parent: get('parent', thingId, undefined),
      text: get('text', richText, []),
      hidden: get('hidden', flag, false),
      locked: get('locked', flag, false),
      copyOf: get('copyOf', thingId, undefined),
      asks: get('asks', readAsks, undefined),
      role: get('role', thingId, undefined),
      told: get('told', readTold, undefined),
      means: get('means', readMeans, undefined),
      ...readGoesBy(value, at),
      enters: get('enters', readEntrance, undefined),
      number: get('number', string, undefined),
      kept: get('drawio', kept, undefined),
      name: get('name', string, undefined),
      link: get('link', string, undefined),
      tooltip: get('tooltip', string, undefined),
      tags: get('tags', list(string), undefined),
      data: get('data', data, undefined),
      placeholders: get('placeholders', flag, undefined),
    };
    if (kind === 'layer') return { ...common, kind };
    const looks = {
      look: get('look', look(still(image)), LOOK),
      textLook: get('textLook', textLook, TEXT_LOOK),
    };
    if (kind === 'line') {
      const leans = get('leans', maybe(oneOf(...LEANINGS)), undefined);
      return {
        ...common,
        ...looks,
        kind,
        from: need('from', end),
        to: need('to', end),
        via: get('via', list(point), []),
        route: get('route', oneOf('straight', 'orthogonal', 'around'), 'straight'),
        ...(leans === undefined ? {} : { leans }),
        apart: get('apart', readApart, undefined),
        upright: get('upright', flag, undefined),
        ...readTied(value, at),
        curved: get('curved', flag, false),
        start: get('start', arrow, NO_ARROW),
        end: get('end', arrow, NO_ARROW),
        flow: get('flow', flow, undefined),
        jump: get('jump', readJump, undefined),
        passage: get('passage', readPassage, undefined),
        trigger: get('trigger', readTrigger, undefined),
        when: get('when', readCheck, undefined),
        body: get('body', readBody, undefined),
        textAt: get('textAt', point, { x: 0, y: 0 }),
        textBy: get('textBy', point, { x: 0, y: 0 }),
      };
    }
    const way = get('way', readWay, undefined);
    const isPlaced = unplaced === undefined || get('box', isBox, false);
    const made: Thing = {
      ...common,
      ...looks,
      kind,
      // The points say what the outline is
      ...(way === undefined ? { shape: need('shape', string) } : { shape: nameOfWay(way), way }),
      component: get('component', readComponent, undefined),
      box: isPlaced ? need('box', box) : { x: 0, y: 0, width: 0, height: 0 },
      rotation: get('rotation', number, 0),
      flipX: get('flipX', flag, false),
      flipY: get('flipY', flag, false),
      params: get('params', record(number), {}),
      image: get('image', still(image), undefined),
      shows: get('shows', maybe(pageId), undefined),
      film: get('film', readFilm(image), undefined),
      chart: get('chart', readChart, undefined),
      ...readLying(value, at),
      container: get('container', flag, false),
      collapsed: get('collapsed', flag, false),
      foldable: get('foldable', flag, false),
      otherSize: get('otherSize', size, undefined),
      placed: get('placed', point, undefined),
      ...readArranged(value, at),
      ports: get('ports', maybe(list(point)), undefined),
    };
    if (!isPlaced) unplaced.set(made, need('box', readSize));
    return made;
  };
/** What is no list is refused when it is read as a box. */
const isBox: Read<boolean> = (value) => !Array.isArray(value) || value.length !== 2;

const page =
  (image: Read<string | undefined>, unplaced?: Unplaced): Read<Page> =>
  (value, at) => {
    const { need, get } = partsOf(value, at);
    return {
      id: need('id', pageId),
      name: need('name', string),
      folder: get('folder', readFolder, undefined),
      cells: get('cells', readCells, undefined),
      things: need('things', list(thing(image, unplaced))),
      grid: get('grid', flag, true),
      gridSize: Math.max(1, get('gridSize', number, 10)),
      background: get('background', color, undefined),
      math: get('math', flag, undefined),
      rules: get('rules', list(readRule), undefined),
      comments: get('comments', list(readComment), undefined),
      slide: get('slide', readSlide, undefined),
      notes: get('notes', readNotes, undefined),
      guides: get('guides', readGuides, undefined),
      opening: get('opening', readOpening, undefined),
      measures: get('measures', readMeasures, undefined),
      paper: get('paper', readPaper, undefined),
      backdrop: get('backdrop', readBackdrop(still(image)), undefined),
      kept: get('drawio', keptPage, undefined),
    };
  };

/** Which way what has no place yet goes on from what leads to it. It is only read: once saved, all of it has a place. */
const readWayOn = oneOf('down', 'right', 'up', 'left');
const ownPage =
  (image: Read<string | undefined>): Read<Page> =>
  (value, at) => {
    const unplaced: Unplaced = new Map();
    const way = partsOf(value, at).get<Direction | undefined>('arrange', readWayOn, undefined);
    const leaning = new Set<ThingId>();
    const screens = shortScreens(isRaw(value) ? value['things'] : undefined);
    const told = withNamesAbove(page(image, unplaced)(value, at), screens, unplaced);
    const read = soundPage(withLineIds(told, way, leaning));
    return onLayer(freed(placed(read, unplaced, way), leaning, way));
  };

/** A thing, and a page, with the pictures in it as they are. */
export const readThing: Read<Thing> = thing(picture);
export const readPage: Read<Page> = page(picture);

/** Whether the text looks like a file of our own form, and not like XML. */
export const isOwn = (text: string): boolean => text.trimStart().startsWith('{');

export function parseJson(source: string): unknown {
  try {
    return JSON.parse(source);
  } catch (error) {
    throw new DiagramError('the drawing is damaged', { cause: error });
  }
}
/** Reads a file of our own form. Throws a `DiagramError` that says where it is wrong. */
export function readOwn(file: unknown): Diagram {
  const { need, get } = partsOf(file, '');
  need('type', oneOf(TYPE));
  const version = need('version', number);
  if (version > VERSION)
    throw new DiagramError('the drawing was made by a later version', { isNewer: true });
  if (version !== VERSION) throw wrong('version', String(VERSION));
  const image = pictureOf(get('pictures', record(picture), {}));
  const pages = need('pages', list(ownPage(image)));
  if (pages.length === 0) throw wrong('pages', 'a list of at least one page');
  const styles = get('styles', readStyles, undefined);
  const kits = get('kits', readKits(thing(image)), undefined);
  const fonts = get('fonts', readFonts, undefined);
  return { pages, styles, kits, fonts, kept: get('drawio', xml, undefined), format: 'json' };
}
