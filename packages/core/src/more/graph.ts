/** Kinds of text that say only what is joined with what: the places come from the lines, as in a flowchart. */
import type { ThingId } from '../brands';
import type { Sketch, SketchEdge } from '../written/sketch';
import { thingsOf, type Home } from '../written/things';
import type { Statement, Telling } from './kind';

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
  return {
    things,
    says: says.map((one, i): Statement => {
      const id = byPlace.get(i) ?? ids.get(one.id ?? '');
      const parent = ids.get(one.parent ?? '');
      return { ...one, id, parent };
    }),
  };
}
