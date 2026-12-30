import type { Item } from './flowItems';
/** The statements of a flowchart of Mermaid about looks and links: `style`, `class`, `linkStyle` and `click`. */
import type { Plan } from './flowPlan';
import { THICK } from './flowWords';
import { restyledText, styleChanges, type SaidLook } from './saying';

const NODE: SaidLook = {
  fill: '#ffffff',
  stroke: '#000000',
  strokeWidth: 1,
  isDashed: false,
  color: '#000000',
};
type LinkStyle = Extract<Item, { kind: 'linkStyle' }>;

const ABOUT = /^(?<word>class|style)\s+(?<names>[^\s,]+(?:\s*,\s*[^\s,]+)*)(?<rest>\s+[\s\S]+)$/u;
const listed = (names: string): string[] => names.split(',').map((name) => name.trim());

/** Asked for one statement after another, when all lines are written. */
export function flowLooks({ was, now, all, edges, isKnown, isHere, linesBefore }: Plan) {
  /** The last statement about the look of each: another one before it would not count. */
  const lastOf = new Map<string, Item>();
  const last = (keys: readonly string[], item: Item): void => {
    keys.forEach((key) => {
      lastOf.set(key, item);
    });
  };
  all.forEach((item) => {
    if (item.kind === 'look') {
      const { word, names = '' } = ABOUT.exec(item.raw)?.groups ?? {};
      if (word === 'style') last(listed(names), item);
    } else if (item.kind === 'linkStyle') {
      const which = item.which === 'default' ? [...was.edges.keys()] : listed(item.which);
      last(
        which.map((key) => `line ${key}`),
        item,
      );
    }
  });
  const isOnly = (key: string, item: Item, names: readonly string[]): boolean =>
    names.length === 1 && lastOf.get(key) === item;
  const done = new Set<string>();
  /** What speaks of lines that are written below it now. */
  const later: string[] = [];
  const nodeChanges = (id: string): Map<string, string> => {
    const node = now.nodes.get(id);
    return node === undefined
      ? new Map<string, string>()
      : styleChanges(was.nodes.get(id)?.look ?? NODE, node.look);
  };
  const edgeChanges = (key: string): Map<string, string> => {
    const look = now.edges.get(key)?.look;
    if (look === undefined) return new Map();
    const changes = styleChanges(was.edges.get(key)?.look ?? NODE, look);
    changes.delete('fill');
    // The signs of the line say that
    changes.delete('stroke-dasharray');
    if (look.strokeWidth === THICK && !look.isDashed) changes.delete('stroke-width');
    return changes;
  };
  return {
    /** `class a,b hot` without those that are gone. */
    look(item: Item): string | undefined {
      const { raw } = item;
      const { word = '', names = '', rest = '' } = ABOUT.exec(raw)?.groups ?? {};
      if (word === '') return raw;
      const ids = listed(names);
      const left = ids.filter((id) => !isKnown(id) || isHere(id));
      const [id] = left;
      if (id === undefined) return undefined;
      if (word === 'style' && isOnly(id, item, left)) {
        const changes = nodeChanges(id);
        done.add(id);
        if (changes.size > 0) return `style ${id} ${restyledText(rest, changes)}`;
      }
      return left.length === ids.length ? raw : `${word} ${left.join(',')}${rest}`;
    },
    /** What a press does, unless the one that it is about is gone. */
    aside(raw: string): string | undefined {
      const id = /^click\s+(?<id>\S+)/u.exec(raw)?.groups?.['id'];
      return id !== undefined && isKnown(id) && !isHere(id) ? undefined : raw;
    },
    /** `before` is how many lines are written above it: it can only speak of those. */
    linkStyle(item: LinkStyle, before: number): string | undefined {
      const { which, style, raw } = item;
      if (which === 'default') return raw;
      const old = listed(which);
      const left = old.filter((key) => edges.includes(key));
      const [key] = left;
      if (key === undefined) return undefined;
      const isAlone = isOnly(`line ${key}`, item, left);
      const changes = isAlone ? edgeChanges(key) : new Map<string, string>();
      if (isAlone) done.add(`line ${key}`);
      const next = restyledText(style, changes);
      const said = (keys: readonly string[]): string =>
        `linkStyle ${keys.map((one) => edges.indexOf(one)).join(',')} ${next}`;
      // One that spoke of a line below it before may still do so
      const isAbove = (one: string): boolean => {
        const at = edges.indexOf(one);
        return at < before || (at === Number(one) && at >= (linesBefore.get(item) ?? 0));
      };
      const below = left.filter((one) => !isAbove(one));
      if (below.length > 0) later.push(said(below));
      const above = left.filter(isAbove);
      if (above.length === 0) return undefined;
      const isSame =
        changes.size === 0 && above.map((one) => edges.indexOf(one)).join(',') === old.join(',');
      return isSame ? raw : said(above);
    },
    /** What no statement said yet. */
    added(): string[] {
      const nodes = [...now.nodes.keys()].flatMap((id) => {
        const changes = nodeChanges(id);
        return done.has(id) || changes.size === 0
          ? []
          : [`style ${id} ${restyledText('', changes)}`];
      });
      const lines = edges.flatMap((key, i) => {
        const changes = edgeChanges(key);
        return done.has(`line ${key}`) || changes.size === 0
          ? []
          : [`linkStyle ${String(i)} ${restyledText('', changes)}`];
      });
      return [...later, ...nodes, ...lines];
    },
  };
}
