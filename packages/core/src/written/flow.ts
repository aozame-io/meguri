/** Flowcharts of Mermaid: `A[Start] --> B{Is it?}`. */
import type { Chain, FlowText, Item } from './flowItems';
import { parseFlow } from './flowText';
import { drafting, type Draft, type Sketch } from './sketch';
import { classes, labelOf, lookIn, type Classes } from './words';

type Drawing = {
  readonly draft: Draft;
  readonly looks: Classes;
  /** Those that lie in no group, wherever they are named. */
  readonly free: ReadonlySet<string>;
};
function drawChain({ lists, links }: Chain, { draft, looks, free }: Drawing): void {
  lists.flat().forEach(({ id, wears, isAside, label, shape, flipped }) => {
    if (isAside !== true)
      draft.node(id, {
        ...(label === undefined ? {} : { label }),
        ...(shape === undefined ? {} : { shape, flipped }),
        ...(free.has(id) ? { group: undefined } : {}),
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

const freeIn = (items: readonly Item[], isFree = false): string[] =>
  items.flatMap((item) => {
    if (item.kind === 'block') return freeIn(item.items, item.word === 'global');
    return isFree && item.kind === 'chain' ? item.lists.flat().map(({ id }) => id) : [];
  });

function sketchOfFlow({ kind, direction, items }: FlowText): Sketch {
  const draft = drafting();
  const looks = classes();
  const free = new Set(kind === 'agents' ? freeIn(items) : []);
  const styles: [string, string][] = [];
  const draw = (item: Item): void => {
    if (item.kind === 'chain') drawChain(item, { draft, looks, free });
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
  const sketch = draft.finish();
  // A lane has no boxes in it. Where somebody wrote some, all are boxes
  const hasLanes =
    kind === 'lanes' &&
    sketch.groups.length > 0 &&
    sketch.groups.every(({ group }) => group === undefined);
  return hasLanes ? { ...sketch, hasLanes } : sketch;
}
export const readFlow = (whole: string): Sketch => sketchOfFlow(parseFlow(whole));
