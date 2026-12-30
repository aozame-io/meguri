/** A page as a slide of a PowerPoint file. */
import type { ThingId } from '../brands';
import { holdsBox, grow, type Box } from '../canvas/geometry';
import { cuts } from '../draw/cutting';
import type { Formulas } from '../draw/formulas';
import { doesMask } from '../draw/masks';
import { drawPng, type Painter } from '../draw/png';
import { boundsOf, sceneOf, type Scene } from '../draw/scene';
import { sceneOfOnly } from '../draw/sceneOnly';
import { measureOn, withFormulas, type Measure } from '../draw/text';
import { boundsWithTexts } from '../draw/textBounds';
import type { XmlElement } from '../file/xml';
import type { Diagram, Line, Page, Shape, Thing } from '../model';
import { around, withInner } from '../shapes/place';
import { SLIDE_PAPER, slideBox, type Slide } from '../slide';
import { themeOf } from '../theme';
import { chartParts } from './chartFrame';
import { layoutFor, paperOf, FOLLOWS, NAMESPACES, treeOf, type LayoutPage } from './layouts';
import { grouped } from './leaves';
import { lineParts } from './lines';
import { emu, x } from './parts';
import { shotPicture } from './pictures';
import { scaled } from './scaling';
import { shapeOf } from './shapes';
import { Relations, type Charts, type Media, type Sheet, type Shot } from './sheet';
import { tableIn, tableOf } from './tables';
import { idsIn, timingOf } from './timing';

export type SlideWork = {
  readonly diagram: Diagram;
  /** The size of all slides of the file. */
  readonly size: Slide;
  readonly layouts: readonly LayoutPage[];
  readonly media: Media;
  readonly charts: Charts;
  readonly slideOf: Sheet['slideOf'];
  readonly measure: Measure;
  readonly formulas: Formulas | undefined;
  readonly painter: Painter | undefined;
};

/** A picture of some things of a page, with all that lies in them. */
async function shotOf(
  page: Page,
  id: ThingId,
  work: SlideWork,
  measure: Measure,
): Promise<Shot | undefined> {
  const scene = sceneOfOnly(sceneOf(page, { measure, live: false, colors: 'light' }), [id]);
  const at = boundsWithTexts(scene, measure);
  if (at === undefined || at.width === 0 || at.height === 0) return undefined;
  const { formulas, painter } = work;
  const picture = await drawPng(
    { ...work.diagram, pages: [page] },
    { only: [id], margin: 0, background: 'none', measure, formulas, painter },
  );
  return { bytes: new Uint8Array(await picture.arrayBuffer()), at };
}

/** The frames that cut something off, and the groups in which a shape does. The format has no word for that, so each is one picture with all that is in it. */
function cutFrames(scene: Scene): Set<string> {
  const { family, placed, order } = scene;
  const inside = (frame: Shape): ThingId[] =>
    [...withInner(family, [frame.id])].filter((id) => id !== frame.id);
  const isCut = (box: Box, id: ThingId): boolean => {
    const bounds = boundsOf(scene, id);
    return bounds !== undefined && !holdsBox(grow(box, 1), bounds);
  };
  const holdsMask = ({ id }: Thing): boolean =>
    (family.within.get(id) ?? []).some((one) => doesMask(family, one));
  return new Set(
    order.flatMap((thing) => {
      if (thing.kind === 'shape' && holdsMask(thing)) return [thing.id];
      const box = placed.get(thing.id)?.box;
      if (thing.kind !== 'shape' || box === undefined || !cuts(thing)) return [];
      return inside(thing).some((id) => isCut(box, id)) ? [thing.id] : [];
    }),
  );
}

/** What is written in the place of others: all that lies in a table or in a frame that is a picture. */
function heldIn(sheet: Sheet, frames: ReadonlySet<string>): (thing: Thing) => boolean {
  const { family, placed } = sheet.scene;
  const cells = new Set(
    [...placed.values()].flatMap((one) => {
      const grid = tableIn(sheet, one);
      return grid === undefined ? [] : [...grid.rows, ...grid.cells.flat()].map(({ id }) => id);
    }),
  );
  return (thing) =>
    cells.has(thing.id) || around(family, thing).some((outer) => frames.has(outer.id));
}

type Made = { readonly thing: Thing; readonly parts: readonly XmlElement[] };
/** Which thing each number on the slide belongs to. */
const thingsBy = (made: readonly Made[]): Map<string, ThingId> =>
  new Map(
    made.flatMap(({ thing, parts }) => parts.flatMap(idsIn).map((id) => [id, thing.id] as const)),
  );
/** What lies in a group is in one there too, however deep. */
function inGroups(sheet: Sheet, made: readonly Made[]): XmlElement[] {
  const { family, placed } = sheet.scene;
  const groupsOf = (thing: Thing): ThingId[] =>
    [thing, ...around(family, thing)]
      .filter((one) => {
        const at = placed.get(one.id);
        return one.kind === 'shape' && one.shape === 'group' && at?.rotation === 0;
      })
      .map(({ id }) => id)
      .toReversed();
  const withGroups = made.map((one) => ({ ...one, groups: groupsOf(one.thing) }));
  const gathered = (all: typeof withGroups, depth: number): XmlElement[] => {
    const runs: { group: ThingId | undefined; members: typeof withGroups }[] = [];
    all.forEach((one) => {
      const group = one.groups[depth];
      const last = runs.at(-1);
      if (last !== undefined && last.group === group) last.members.push(one);
      else runs.push({ group, members: [one] });
    });
    return runs.flatMap(({ group, members }) => {
      if (group === undefined) return members.flatMap(({ parts }) => parts);
      const inner = gathered(members, depth + 1);
      const at = placed.get(group);
      if (inner.length < 2 || at === undefined) return inner;
      const name = at.shape.name ?? 'Group';
      return [grouped({ id: sheet.nextId(), name }, at.box, inner)];
    });
  };
  return gathered(withGroups, 0);
}

/** How a page gets onto a slide: a slide as large as it can be, and a drawing so that its letters can be read. */
const ROOM = 40;
const LARGEST = 2;
function fittingOf(page: Page, scene: Scene, { size, measure }: SlideWork) {
  const slide = slideBox(page);
  const box = slide ?? boundsWithTexts(scene, measure) ?? { x: 0, y: 0, width: 1, height: 1 };
  const room = slide === undefined ? ROOM : 0;
  const most = slide === undefined ? LARGEST : Infinity;
  const by = Math.min(
    most,
    (size.width - 2 * room) / Math.max(1, box.width),
    (size.height - 2 * room) / Math.max(1, box.height),
  );
  return {
    by,
    x: emu((size.width - box.width * by) / 2 - box.x * by),
    y: emu((size.height - box.height * by) / 2 - box.y * by),
  };
}

/** The slide, and what it leads to. */
export async function slideFile(
  page: Page,
  work: SlideWork,
): Promise<{ readonly file: XmlElement; readonly relations: Relations }> {
  const measure = measureOn(page, withFormulas(work.measure, work.formulas));
  const scene = sceneOf(page, { measure, live: false, colors: 'light' });
  const theme = themeOf(work.diagram.styles);
  const fitting = fittingOf(page, scene, { ...work, measure });
  const relations = new Relations();
  const { at, holders } = layoutFor(page, work.layouts);
  relations.add('slideLayout', `../slideLayouts/slideLayout${String(at + 1)}.xml`);
  const ids = new Map(scene.order.map(({ id }, i) => [id, i + 2]));
  let last = scene.order.length + 1;
  const nextId = (): number => {
    last += 1;
    return last;
  };
  const shoot = (thing: Shape | Line): Promise<Shot | undefined> => {
    // Alone, without what lies in it, and as the rules have made it already
    const inner = withInner(scene.family, [thing.id]);
    const things = page.things.flatMap((one) =>
      one.id === thing.id ? [thing] : inner.has(one.id) ? [] : [one],
    );
    return shotOf({ ...page, things, rules: undefined }, thing.id, work, measure);
  };
  const sheet: Sheet = {
    scene,
    measure,
    theme,
    relations,
    media: work.media,
    charts: work.charts,
    scale: fitting.by,
    slideOf: work.slideOf,
    shoot,
    idOf: (id) => ids.get(id) ?? nextId(),
    ties: new Map(),
    nextId,
  };
  const frames = cutFrames(scene);
  const isHeld = heldIn(sheet, frames);
  const shown = scene.order.filter((thing) => thing.kind !== 'layer' && !isHeld(thing));
  const partsOf = async (thing: Thing): Promise<XmlElement[]> => {
    const [placed, laid] = [scene.placed.get(thing.id), scene.lines.get(thing.id)];
    if (laid !== undefined) return lineParts(sheet, laid);
    if (placed === undefined || thing.kind !== 'shape') return [];
    if (frames.has(thing.id)) {
      const shot = await shotOf(page, thing.id, work, measure);
      const called = {
        id: sheet.idOf(thing.id),
        name: thing.name ?? 'Frame',
        tells: thing.tooltip,
      };
      return shot === undefined ? [] : [shotPicture(sheet, shot, called)];
    }
    if (placed.shape.chart !== undefined) return chartParts(sheet, placed);
    const grid = tableIn(sheet, placed);
    if (grid !== undefined) {
      sheet.ties.set(thing.id, 'four');
      return [tableOf(sheet, placed, grid)];
    }
    const one = await shapeOf(sheet, placed, holders.get(thing.id));
    return one === undefined ? [] : [one];
  };
  const parts = new Map<string, XmlElement[]>();
  // The lines come after the shapes, which say first where a line can be tied to them
  const late = (kind: Thing['kind']): Thing[] => shown.filter((thing) => thing.kind === kind);
  // oxlint-disable-next-line no-restricted-syntax -- one after the other: a browser has room for few large canvases at once
  for (const thing of [...late('shape'), ...late('line')])
    // oxlint-disable-next-line no-await-in-loop
    parts.set(thing.id, await partsOf(thing));
  const made = shown.map((thing) => ({ thing, parts: parts.get(thing.id) ?? [] }));
  const drawn = inGroups(sheet, made);
  const tree = treeOf(drawn, paperOf(page.background ?? SLIDE_PAPER, theme));
  const timing = timingOf(page, drawn, { thingOf: thingsBy(made), height: work.size.height });
  const isAsLarge = fitting.by === 1 && fitting.x === 0 && fitting.y === 0;
  return {
    file: x('p:sld', NAMESPACES, isAsLarge ? tree : scaled(tree, fitting), FOLLOWS, timing),
    relations,
  };
}
