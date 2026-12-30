/** Flowcharts of Mermaid: `A[Start] --> B{Is it?}`. */
import type { Chain, FlowText, Item } from './flowItems';
import { parseFlow } from './flowText';
import { drafting, type Draft, type Sketch, type SketchGroup } from './sketch';
import { classes, labelOf, lookIn, type Classes } from './words';

type Drawing = {
  readonly draft: Draft;
  readonly looks: Classes;
  /** What each lies in. Nothing for those that lie in no group, wherever they are named. */
  readonly homes: ReadonlyMap<string, string | undefined>;
};
function drawChain({ lists, links }: Chain, { draft, looks, homes }: Drawing): void {
  lists.flat().forEach(({ id, wears, isAside, label, shape, flipped }) => {
    if (isAside !== true)
      draft.node(id, {
        ...(label === undefined ? {} : { label }),
        ...(shape === undefined ? {} : { shape, flipped }),
        group: homes.get(id),
      });
    if (wears !== '') looks.wear(id, wears.slice(3));
  });
  links.forEach((link, i) => {
    const look = {
      ...(link.isThick ? { strokeWidth: 3 } : {}),
      ...(link.isDotted ? { dash: [3, 3] } : {}),
    };
    const { start, end, isHidden: hidden } = link;
    const label = labelOf(link.text);
    lists[i]?.forEach(({ id: from }) => {
      lists[i + 1]?.forEach(({ id: to }) => {
        draft.edges.push({ from, to, label, start, end, look, hidden });
      });
    });
  });
}

/** `linkStyle 0,2 stroke:red` or `linkStyle default …` */
function restyled(draft: Draft, styles: readonly (readonly [string, string])[]): void {
  styles.forEach(([which, style]) => {
    const numbers = which === 'default' ? draft.edges.keys() : which.split(',').map(Number);
    numbers.forEach((i) => {
      const edge = draft.edges[i];
      if (edge !== undefined)
        draft.edges[i] = { ...edge, look: { ...edge.look, ...lookIn(style) } };
    });
  });
}

/**
 * The group that each lies in: of all that name it, the first one that ends. So one that is named in a group and again in
 * another one inside of that lies in the inner one. A group can be named in another one too, and lies there then.
 */
function homesIn(all: readonly Item[], free: readonly string[]): Map<string, string | undefined> {
  const homes = new Map<string, string | undefined>(free.map((id) => [id, undefined]));
  const visit = (items: readonly Item[], open: readonly string[]): void => {
    items.forEach((item) => {
      if (item.kind === 'block')
        visit(item.items, item.word === 'global' ? open : [...open, item.id]);
    });
    const home = open.at(-1);
    if (home === undefined) return;
    items.forEach((item) => {
      const named =
        item.kind === 'block'
          ? [item.id]
          : item.kind === 'chain'
            ? item.lists.flat().flatMap(({ id, isAside }) => (isAside === true ? [] : [id]))
            : [];
      named.forEach((id) => {
        // None comes to lie in itself
        if (homes.has(id) || open.includes(id) || isAround(homes, id, home)) return;
        homes.set(id, home);
      });
    });
  };
  visit(all, []);
  return homes;
}
/** Whether `id` is what the other one lies in, or further out. */
function isAround(
  homes: ReadonlyMap<string, string | undefined>,
  id: string,
  other: string | undefined,
): boolean {
  return other !== undefined && (other === id || isAround(homes, id, homes.get(other)));
}

const freeIn = (items: readonly Item[], isFree = false): string[] =>
  items.flatMap((item) => {
    if (item.kind === 'block') return freeIn(item.items, item.word === 'global');
    return isFree && item.kind === 'chain' ? item.lists.flat().map(({ id }) => id) : [];
  });

const groupIn = (one: SketchGroup, group: string | undefined): SketchGroup => ({ ...one, group });
/** Each group behind the one that it lies in. */
const outerFirst = (
  groups: readonly SketchGroup[],
  homes: ReadonlyMap<string, string | undefined>,
  home?: string,
): SketchGroup[] =>
  groups
    .filter(({ id }) => homes.get(id) === home)
    .flatMap((one) => [[one], outerFirst(groups, homes, one.id)].flat());

function sketchOfFlow({ kind, direction, items }: FlowText): Sketch {
  const draft = drafting();
  const looks = classes();
  const homes = homesIn(items, kind === 'agents' ? freeIn(items) : []);
  const styles: [string, string][] = [];
  const draw = (item: Item): void => {
    if (item.kind === 'chain') drawChain(item, { draft, looks, homes });
    else if (item.kind === 'look') looks.read(item.raw);
    else if (item.kind === 'linkStyle') styles.push([item.which, item.style]);
    else if (item.kind === 'turn') draft.turn(item.to);
    else if (item.kind === 'block' && item.word === 'global') item.items.forEach(draw);
    else if (item.kind === 'block') {
      draft.openGroup(item.id, item.label);
      item.items.forEach(draw);
      draft.closeGroup();
    }
  };
  draft.turn(direction);
  items.forEach(draw);
  looks.looksOf(draft.nodes.keys()).forEach((look, id) => {
    draft.node(id, { look });
  });
  restyled(draft, styles);
  const drawn = draft.finish();
  const sketch = {
    ...drawn,
    groups: outerFirst(drawn.groups, homes).map((one) => groupIn(one, homes.get(one.id))),
  };
  // A lane has no boxes in it. Where somebody wrote some, all are boxes
  const hasLanes =
    kind === 'lanes' &&
    sketch.groups.length > 0 &&
    sketch.groups.every(({ group }) => group === undefined);
  return hasLanes ? { ...sketch, hasLanes } : sketch;
}
export const readFlow = (whole: string): Sketch => sketchOfFlow(parseFlow(whole));
