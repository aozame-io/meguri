/** Everything on a slide of a PowerPoint file, or on what lies behind it. */
import { ThingId, sure } from '../brands';
import { newShape } from '../file/fresh';
import type { XmlElement } from '../file/xml';
import type { Shape, Thing } from '../model';
import { chartFrom } from './deckCharts';
import { isLineLike, lineFrom, tied, type LooseLine } from './deckLines';
import { fillIn, type Filling } from './deckLooks';
import { treeIn, type DeckWork } from './deckPart';
import {
  aboutOf,
  MISSING,
  placeIn,
  placesFor,
  shapeFrom,
  type About,
  type Placing,
} from './deckShapes';
import { spaceIn, standIn, type Space, type Stand } from './deckSpace';
import { tableFrom } from './deckTables';
import { allIn, deepIn, into, saying } from './deckXml';

type Around = {
  readonly parent: ThingId;
  readonly space: Space;
  readonly outer: Filling | undefined;
};
export type DeckThings = {
  readonly things: readonly Thing[];
  /** Which thing each number on the slide belongs to. */
  readonly ids: ReadonlyMap<string, string>;
};
/** Where something is that cannot be shown. */
const missing = ({ id, parent, stand }: Placing, about: About): Shape => {
  const shape = newShape('rectangle', parent, stand.box);
  return { ...shape, ...about, id, look: { ...shape.look, fill: undefined, ...MISSING } };
};
const isWritten = (element: XmlElement): boolean =>
  deepIn(into(element, 'txBody'), 't').some((one) => saying(one) !== '');

/** `isBehind`: of what lies behind a slide the places are left out, which only say where something goes. */
export function thingsFrom(
  work: DeckWork,
  layer: ThingId,
  slide: Space,
  isBehind: boolean,
): DeckThings {
  const ids = new Map<string, string>();
  const used = new Set<string>();
  const loose = new Map<string, LooseLine>();
  /** Files from other programs give the same number twice at times. */
  const idFor = (element: XmlElement): ThingId => {
    const number =
      allIn(element)
        .map((one) => into(one, 'cNvPr')?.attrs['id'])
        .find((one) => one !== undefined) ?? '0';
    const own = sure(ThingId, `${work.prefix}${number}`);
    const id = used.has(own) ? sure(ThingId, `${own}-${String(used.size)}`) : own;
    used.add(id);
    if (!ids.has(number)) ids.set(number, id);
    return id;
  };
  const standOf = (element: XmlElement, space: Space): Stand | undefined => {
    const holders = [element, ...placesFor(element, work)];
    const xfrm = holders
      .map((one) => into(one, 'spPr', 'xfrm') ?? into(one, 'xfrm'))
      .find((one) => one !== undefined);
    return xfrm && standIn(space, xfrm);
  };

  function framed(element: XmlElement, placing: Placing, space: Space): Thing[] {
    const data = into(element, 'graphic', 'graphicData');
    const about = aboutOf(element, work);
    const { id, parent, stand } = placing;
    const table = into(data, 'tbl');
    if (table !== undefined)
      return tableFrom(table, { id, parent, box: stand.box, about }, space.by, work);
    const file = (name: string, attr: string): XmlElement | undefined =>
      work.part.drawn.get(into(data, name)?.attrs[attr] ?? '');
    const chart = file('chart', 'r:id');
    const drawn = chart && chartFrom(chart, placing, about, work);
    if (drawn !== undefined) return [drawn];
    const list = into(file('relIds', 'r:dm'), 'spTree');
    if (list !== undefined) {
      const { box } = stand;
      const group = { ...newShape('group', parent, box), ...about, id };
      const inner: Space = {
        ...space,
        from: { x: 0, y: 0 },
        width: box.width,
        height: box.height,
        flipX: false,
        flipY: false,
        onSlide: (point) => space.onSlide({ x: box.x + point.x, y: box.y + point.y }),
      };
      return [group, ...inside(list, { parent: id, space: inner, outer: undefined })];
    }
    // An embedded file brings a picture of itself
    const [picture] = deepIn(data, 'pic');
    const shown = picture && shapeFrom(picture, placing, work);
    return [shown === undefined ? missing(placing, about) : { ...shown, ...about }];
  }

  function thingsOf(element: XmlElement, around: Around): Thing[] {
    const { parent, space, outer } = around;
    if (isBehind && placeIn(element) !== undefined) return [];
    if (element.name === 'grpSp') {
      const own = into(element, 'grpSpPr');
      const xfrm = into(own, 'xfrm');
      const id = idFor(element);
      // Without a place it is only a list of things
      if (xfrm === undefined) return inside(element, around);
      const stand = standIn(space, xfrm);
      const { box, rotation } = stand;
      const within = {
        parent: id,
        space: spaceIn(space, stand, xfrm),
        outer: fillIn(own, work.painter, { outer }),
      };
      const inner = inside(element, within);
      if (inner.length === 0) return [];
      const about = aboutOf(element, work);
      return [{ ...newShape('group', parent, box), ...about, id, rotation }, ...inner];
    }
    if (!['sp', 'pic', 'cxnSp', 'graphicFrame'].includes(element.name)) return [];
    const stand = standOf(element, space);
    if (stand === undefined) return [];
    const placing: Placing = { id: idFor(element), parent, stand, outer };
    if (element.name === 'graphicFrame') return framed(element, placing, space);
    if (element.name === 'cxnSp' || (isLineLike(element) && !isWritten(element))) {
      const line = lineFrom(element, placing, space, work);
      loose.set(placing.id, line);
      return [line.line];
    }
    const shape = shapeFrom(element, placing, work);
    return shape === undefined ? [] : [shape];
  }
  const inside = (tree: XmlElement | undefined, around: Around): Thing[] =>
    allIn(tree).flatMap((element) => thingsOf(element, around));

  const found = inside(treeIn(work.part), { parent: layer, space: slide, outer: undefined });
  return { things: tied(found, loose, ids), ids };
}
