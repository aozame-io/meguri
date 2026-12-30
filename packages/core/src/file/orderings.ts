/** The containers that lay out what is in them, in a file: with the words of diagrams.net where it has some for it. */
import { ORDERS, type OrderName, type Ordering } from '../ordering';
import { numberOf, type Find } from './find';
import { flag, number, oneOf, partsOf, type Read } from './values';

const GAP = 40;
const OWN = 'meguriOrder';

export const readOrdering: Read<Ordering> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    by: need('by', oneOf(...ORDERS)),
    gap: get('gap', number, GAP),
    isTurned: get('isTurned', flag, false),
  };
};

const FLOWS = { north: ['down'], south: ['down', true], west: ['right'], east: ['right', true] };
/** What the words of diagrams.net mean. */
function known(find: Find): readonly [by: string, isTurned?: boolean] | undefined {
  const layout = find('childLayout');
  if (layout === 'treeLayout') return find('horizontalTree') === '0' ? ['tree'] : ['treeRight'];
  if (layout === 'flowLayout') {
    const flow = new Map(Object.entries(FLOWS)).get(find('flowOrientation') ?? 'north') ?? [];
    return [String(flow[0] ?? 'down'), flow[1] === true];
  }
  if (layout === 'circleLayout') return ['circle'];
  if (layout === 'organicLayout') return ['organic'];
  return layout === 'radialTree' ? ['radial'] : undefined;
}
export function orderingOf(find: Find): Ordering | undefined {
  const [own, gap, turned] = find(OWN)?.split(' ') ?? [];
  const [name, isTurned = false] = own === undefined ? (known(find) ?? []) : [own, turned === '1'];
  const by = ORDERS.find((one) => one === name);
  return by && { by, gap: numberOf(gap, GAP), isTurned };
}

const THEIRS: Partial<Readonly<Record<OrderName, Record<string, string>>>> = {
  tree: { childLayout: 'treeLayout', horizontalTree: '0' },
  treeRight: { childLayout: 'treeLayout', horizontalTree: '1' },
  circle: { childLayout: 'circleLayout' },
  organic: { childLayout: 'organicLayout' },
  radial: { childLayout: 'radialTree' },
};
export function orderingIn(ordering: Ordering | undefined): Record<string, string | undefined> {
  if (ordering === undefined) return {};
  const { by, gap, isTurned } = ordering;
  const way = { down: ['north', 'south'], right: ['west', 'east'] };
  const flow = by === 'down' || by === 'right' ? way[by][isTurned ? 1 : 0] : undefined;
  return {
    ...(flow === undefined ? THEIRS[by] : { childLayout: 'flowLayout', flowOrientation: flow }),
    [OWN]: `${by} ${String(gap)} ${isTurned ? '1' : '0'}`,
  };
}
