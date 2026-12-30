/** What a drawing says, in parts of Markdown: a picture, a list, a table. Each is found again by the id of what it is about. */
import { NO_THING, type ThingId } from '../brands';
import { databaseIn } from '../database/tables';
import { gridOf, plainly, sheetsOf } from '../database/tableSheet';
import { sceneOf, type Scene } from '../draw/scene';
import { guessed, measureOn } from '../draw/text';
import type { Diagram, Page, Thing } from '../model';
import { groupsOn, labelAt } from '../play/doings';
import { isWholeScreen, nameOf, prototypeOf, type Prototype } from '../play/moves';
import { valuedIn } from '../play/values';
import { NO_STYLES } from '../style';
import type { Language } from '../templates/template';
import { termOfCheck, termShown } from '../term';
import type { Check, Trigger } from '../trigger';
import type { Made } from './marks';
import { talkOf, type Talk } from './talk';
import { calledBy, keyOf, lines } from './texts';
import { PART_WORDS, type Words } from './words';

/** A page of the drawing that a document shows a picture of. */
export type Shown = { readonly page: number; readonly file: string };
type PageParts = {
  readonly picture: Made;
  readonly tables: readonly Made[];
  readonly links: readonly Made[];
  /** The list of the screens, and each of them. */
  readonly screens: readonly Made[];
  /** Whether what counts as a screen is drawn as one, and not only joined by lines. */
  readonly hasFrames: boolean;
};
export type Facts = Talk & {
  readonly pages: readonly PageParts[];
  readonly shown: readonly Shown[];
};

/** Texts such as Mermaid and SQL are read anew each time: what is in them keeps only its name there. */
const thingKey = (thing: Thing | undefined): string => keyOf(thing?.told?.key ?? thing?.id ?? '');
const isRead = ({ things }: Page): boolean => things.some(({ told }) => told?.text !== undefined);
/** One of a text goes by its place among those, so that pages that are drawn can come before it. */
const pageKey = (page: Page, { pages }: Diagram): string =>
  isRead(page) ? `text-${String(pages.filter(isRead).indexOf(page) + 1)}` : keyOf(page.id);

/** What a thing is called, or else what it lies in. */
function nameIn(scene: Scene, id: ThingId | undefined): string {
  const thing = scene.family.byId.get(id ?? NO_THING);
  if (thing?.kind !== 'shape') return '';
  return calledBy(thing) || nameIn(scene, thing.parent);
}

function linksOn(scene: Scene): string[][] {
  return scene.order.flatMap((thing) => {
    if (thing.kind !== 'line') return [];
    const [from, to] = [nameIn(scene, thing.from.thing), nameIn(scene, thing.to.thing)];
    const isBack = thing.end.head === 'none' && thing.start.head !== 'none';
    if (from === '' || to === '') return [];
    const [first, second] = isBack ? [to, from] : [from, to];
    return [[first, second, calledBy(thing)].map((text) => plainly(text))];
  });
}

const SECOND = 1000;
const cueOf = (trigger: Trigger | undefined, { press, cues, key, wait }: Words): string => {
  if (trigger === undefined) return press;
  if (trigger.on === 'key') return key(trigger.key);
  return trigger.on === 'wait' ? wait(trigger.time / SECOND) : cues[trigger.on];
};

type Screened = {
  readonly scene: Scene;
  readonly prototype: Prototype;
  readonly styles: Diagram['styles'];
  readonly words: Words;
};
const whenOf = (check: Check | undefined, { styles = NO_STYLES }: Screened): string =>
  check === undefined
    ? ''
    : termShown('term' in check ? check.term : termOfCheck(check), valuedIn(styles));
/** Each thing that can be done on a screen: where, how, when, and where it leads. */
function movesOn(id: ThingId, of: Screened): string[][] {
  const { scene, prototype, words } = of;
  const { whole, back } = words.moves;
  return groupsOn(scene, prototype, id).flatMap(({ at, trigger, moves, acts, visit }) => {
    const cue = cueOf(trigger, words);
    const place = at === id ? '' : labelAt(scene, at, []);
    const row = (where: string, check: Check | undefined, to: string): string[] =>
      [where, cue, whenOf(check, of), to].map((text) => plainly(text));
    const rows = moves.map(({ label, to, when }) => {
      const name = nameOf(scene, to);
      // Without a word on the line, its label is only where it leads
      return row(place || (label === name ? whole : label), when, name);
    });
    rows.push(
      ...acts.flatMap(({ act, when }) => ('back' in act ? [row(place || whole, when, back)] : [])),
    );
    if (visit !== undefined && moves.length === 0) rows.push(row(place || whole, undefined, visit));
    return rows;
  });
}
/** The screens of a page. Boxes that are only joined by lines count where nothing is drawn as a screen. */
function screensOn(scene: Scene, prototype: Prototype): { ids: ThingId[]; hasFrames: boolean } {
  const shapes = scene.order.filter(({ kind }) => kind === 'shape').map(({ id }) => id);
  const own = shapes.filter((id) => isWholeScreen(scene, id));
  if (own.length > 0) return { ids: own, hasFrames: true };
  const reached = new Set(shapes.flatMap((id) => prototype.from(id).map(({ to }) => to)));
  const joined = shapes.filter((id) => reached.has(id) || prototype.from(id).length > 0);
  return { ids: joined, hasFrames: false };
}
const said = (names: ReadonlySet<string> = new Set()): string =>
  [...names].map((name) => plainly(name)).join(', ');
function screenParts(key: string, of: Screened): Made[] {
  const { scene, prototype, words } = of;
  const { ids } = screensOn(scene, prototype);
  const from = new Map<ThingId, Set<string>>();
  const to = new Map<ThingId, Set<string>>();
  const note = (map: typeof from, id: ThingId, name: string): void => {
    map.set(id, new Set([...(map.get(id) ?? []), name]));
  };
  ids.forEach((id) => {
    prototype.from(id).forEach((move) => {
      if (!ids.includes(move.to)) return;
      note(to, id, nameOf(scene, move.to));
      note(from, move.to, nameOf(scene, id));
    });
  });
  const { screen, comesFrom, leadsTo } = words.screens;
  const list = gridOf(
    ['#', screen, comesFrom, leadsTo],
    ids.map((id, i) => [
      String(i + 1),
      plainly(nameOf(scene, id)),
      said(from.get(id)),
      said(to.get(id)),
    ]),
  );
  const { at, cue, when, to: where } = words.moves;
  return ids.length === 0
    ? []
    : [
        { id: `screens ${key}`, text: list },
        ...ids.map((id) => {
          const shape = scene.family.byId.get(id);
          const rows = movesOn(id, of);
          const does = rows.length === 0 ? words.noMoves : gridOf([at, cue, when, where], rows);
          const about = shape?.tooltip === undefined ? [] : [lines(shape.tooltip)];
          const text = [`### ${plainly(nameOf(scene, id))}`, ...about, does].join('\n\n');
          return { id: `screen ${thingKey(shape)}`, text, ask: words.asks.screen };
        }),
      ];
}

/** `folder`: where the pictures lie, from the document. */
export function factsOf(diagram: Diagram, language: Language, folder: string): Facts {
  const words = PART_WORDS[language];
  const shown: Shown[] = [];
  const pages = diagram.pages.flatMap((page, at): PageParts[] => {
    if (!page.things.some((thing) => thing.kind !== 'layer' && !thing.hidden)) return [];
    const scene = sceneOf(page, { measure: measureOn(page, guessed), live: false });
    const key = pageKey(page, diagram);
    const file = `${key.replaceAll(/[^\w-]/gu, '_')}.svg`;
    shown.push({ page: at, file });
    const title = plainly(page.name);
    const picture = {
      id: `page ${key}`,
      text: `## ${title}\n\n![${title}](${encodeURI(folder).replaceAll(/[()]/gu, (sign) => (sign === '(' ? '%28' : '%29'))}/${file})`,
      ask: words.asks.page,
    };
    const database = databaseIn(page);
    const tables = sheetsOf(database, words.table, '###').map(({ id, text }) => ({
      id: `table ${thingKey(scene.family.byId.get(id))}`,
      text,
    }));
    const prototype = prototypeOf(scene);
    const { hasFrames } = screensOn(scene, prototype);
    const { from, to, what } = words.links;
    const rows = tables.length > 0 ? [] : linksOn(scene);
    return [
      {
        picture,
        tables,
        links:
          rows.length === 0 ? [] : [{ id: `links ${key}`, text: gridOf([from, to, what], rows) }],
        screens:
          tables.length > 0
            ? []
            : screenParts(key, { scene, prototype, styles: diagram.styles, words }),
        hasFrames,
      },
    ];
  });
  return { pages, shown, ...talkOf(diagram, words) };
}
