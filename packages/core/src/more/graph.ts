/** Kinds of text that say only what is joined with what: the places come from the lines, as in a flowchart. */
import type { ThingId } from '../brands';
import type { Sketch, SketchEdge } from '../written/sketch';
import { thingsOf, type Home } from '../written/things';
import type { Statement, Telling } from './kind';
import { foundIn, type TextLine } from './lines';

/** The names in `class a,b hot` and `style a fill:red`. */
export function wearersIn(line: TextLine): Pick<Statement, 'refs' | 'least'> {
  const about = foundIn(line, /^(?:class|style)\s+(?<names>[^\s,]+(?:\s*,\s*[^\s,]+)*)\s/diu);
  const [start = 0] = about?.at('names') ?? [];
  const refs = [...(about?.words['names'] ?? '').matchAll(/[^\s,]+/gu)].map(
    ({ 0: name, index }) => ({ name, at: [start + index, start + index + name.length] }) as const,
  );
  return { refs, least: Math.min(1, refs.length) };
}

/** `says` names nodes and groups by their names. Lines get their statement by `edges`. */
export function graphOn(
  sketch: Sketch,
  home: Home,
  says: readonly Statement[],
  edges: readonly { readonly at: number; readonly edge: SketchEdge }[],
): Telling {
  const ids = new Map<string, string>();
  const lines = new Map<number, string>();
  const things = thingsOf(sketch, {
    ...home,
    name(id: ThingId, key: string) {
      ids.set(key, id);
      home.name?.(id, key);
    },
    nameLine(id: ThingId, number: number) {
      lines.set(number, id);
      home.nameLine?.(id, number);
    },
  });
  const byPlace = new Map(
    edges.map(({ at, edge }) => [at, lines.get(sketch.edges.indexOf(edge))] as const),
  );
  const isSaid = new Set(says.map(({ id }) => id));
  return {
    things,
    // Those that only a line names
    names: new Map([...ids].flatMap(([key, id]) => (isSaid.has(key) ? [] : [[id, key]]))),
    says: says.map((one, i): Statement => {
      const id = byPlace.get(i) ?? ids.get(one.id ?? '');
      const parent = ids.get(one.parent ?? '');
      return { ...one, id, parent, closes: ids.get(one.closes ?? '') };
    }),
  };
}
