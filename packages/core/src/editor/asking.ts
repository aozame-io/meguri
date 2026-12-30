/** Components that say what may be different in their copies, and the answers that a copy gives. */
import { ASKS, asksNothing, type AskKind, type Asks } from '../asks';
import { NO_THING, type ThingId } from '../brands';
import { plain, type Shape, type Thing } from '../model';
import { around, familyOf, withInner } from '../shapes/place';
import { componentsOf } from './components';
import { canHold } from './containers';
import type { Editor } from './editor';
import { patched } from './edits';
import { copyAround, mainsOf, type Main } from './linking';
import { saying } from './restyling';
import { originIn, roleOf, switched } from './varying';

/** What the chosen thing in a component asks its copies for. */
export type AskState = {
  readonly asks: Asks;
  /** What it can ask for. */
  readonly kinds: readonly AskKind[];
  readonly canBeSlot: boolean;
};
/** One thing that the chosen copy can answer. */
export type Question = {
  readonly name: string;
  /** The things in the copy that it is about. */
  readonly ids: readonly ThingId[];
} & (
  | { readonly kind: 'words'; readonly now: string }
  | { readonly kind: 'shown'; readonly now: boolean }
  /** The components that it can be a copy of, by the ids of those. */
  | {
      readonly kind: 'swap';
      readonly now: string;
      readonly all: readonly { readonly id: string; readonly name: string | undefined }[];
    }
);

export function askCommands(editor: Editor) {
  const only = (): Thing | undefined => {
    const [first, second] = editor.chosen();
    return second === undefined ? first : undefined;
  };
  /** Whether it is a component or lies in one. */
  const isInMain = (thing: Thing): boolean =>
    [thing, ...around(familyOf(editor.page().things), thing)].some(
      (one) => one.kind === 'shape' && one.component !== undefined,
    );
  const copyNow = (): { copy: Shape; main: Main } | undefined => {
    const thing = only();
    return thing && copyAround(editor.diagram(), familyOf(editor.page().things), thing);
  };
  /** What stands in the copy for things of its component. */
  const twinsOf = ({ copy, main }: { copy: Shape; main: Main }): ((of: Thing) => Thing[]) => {
    const { things } = editor.page();
    const inside = withInner(familyOf(things), [copy.id]);
    const pieces = things.filter(({ id }) => inside.has(id));
    return (of) =>
      of.id === main.shape.id
        ? [copy]
        : pieces.filter(
            // One that was exchanged is a copy of something else now
            ({ copyOf, role }) => copyOf === of.id || role === roleOf(of),
          );
  };
  /** The component that one in the list stands for: the first of its variants. */
  const listedAs = (main: Main | undefined): string => {
    const set = main?.shape.component?.set;
    const first = mainsOf(editor.diagram()).find(
      ({ shape }) => set !== undefined && shape.component?.set === set,
    );
    return (first ?? main)?.shape.id ?? '';
  };
  const choices = () => {
    const { pages, kits = [] } = editor.diagram();
    return [pages, ...kits.map(({ page }) => [page])].flatMap((those) =>
      componentsOf({ pages: those, kept: undefined }).map(({ id, name }) => ({ id, name })),
    );
  };
  const questionOf = (kind: AskKind, name: string, things: readonly Thing[]): Question[] => {
    const [first] = things;
    if (first === undefined) return [];
    const ids = things.map(({ id }) => id);
    if (kind === 'words') return [{ kind, name, ids, now: plain(first.text) }];
    if (kind === 'shown') return [{ kind, name, ids, now: !first.hidden }];
    const origin = originIn(editor.diagram())(first);
    return [{ kind, name, ids, now: listedAs(origin), all: choices() }];
  };
  return {
    /** Nothing for what lies in no component. */
    asks(): AskState | undefined {
      const thing = only();
      if (thing === undefined || thing.kind === 'layer' || !isInMain(thing)) return undefined;
      const isMain = thing.kind === 'shape' && thing.component !== undefined;
      const isCopy = !isMain && originIn(editor.diagram())(thing) !== undefined;
      return {
        asks: thing.asks ?? {},
        kinds: ASKS.filter((kind) => (kind === 'swap' ? isCopy : kind === 'words' || !isMain)),
        canBeSlot: thing.kind === 'shape' && !isMain && canHold(thing),
      };
    },
    /** Asks the copies for something under a name, or no longer. */
    askFor(change: Asks): void {
      const [kind] = Object.keys(change);
      editor.edit(
        (page) =>
          patched(page, editor.selection(), (thing) => {
            const asks = { ...thing.asks, ...change };
            return { ...thing, asks: asksNothing(asks) ? undefined : asks };
          }),
        { group: `asks ${kind ?? ''}` },
      );
    },
    /** What the chosen copy can answer, in the order of its component. */
    questions(): Question[] {
      const at = copyNow();
      if (at === undefined || at.main.things.every(({ asks }) => asks === undefined)) return [];
      const twins = twinsOf(at);
      const asked = at.main.things.flatMap((thing) =>
        ASKS.flatMap((kind) => {
          const name = thing.asks?.[kind];
          return name === undefined ? [] : [{ kind, name, key: `${kind} ${name}`, thing }];
        }),
      );
      return [...Map.groupBy(asked, ({ key }) => key).values()].flatMap((those) => {
        const [first] = those;
        if (first === undefined) return [];
        return questionOf(
          first.kind,
          first.name,
          those.flatMap(({ thing }) => twins(thing)),
        );
      });
    },
    sayInCopy(ids: readonly string[], words: string): void {
      editor.edit(
        (page) =>
          patched(page, ids, (thing) => (thing.kind === 'layer' ? thing : saying(thing, words))),
        { group: `answer ${ids.join(' ')}` },
      );
    },
    showInCopy(ids: readonly string[], on: boolean): void {
      editor.edit((page) => patched(page, ids, (thing) => ({ ...thing, hidden: !on })));
    },
    /** Makes copies in the chosen copy ones of another component. What was changed in them stays where that has the same. */
    swapInCopy(ids: readonly ThingId[], component: string): void {
      const at = copyNow();
      const diagram = editor.diagram();
      const to = mainsOf(diagram).find(({ shape }) => shape.id === component);
      if (at === undefined || to === undefined) return;
      const originOf = originIn(diagram);
      const roles = new Map(at.main.things.map((thing) => [thing.id, roleOf(thing)]));
      editor.edit((page) =>
        ids.reduce((next, id) => {
          const piece = next.things.find((thing) => thing.id === id);
          const from = piece && originOf(piece);
          if (piece === undefined || from === undefined || from.shape.id === to.shape.id)
            return next;
          const role = roles.get(piece.copyOf ?? NO_THING) ?? piece.role;
          return patched(switched(next, id, { diagram, from, to }), [id], (thing) => ({
            ...thing,
            role,
          }));
        }, page),
      );
    },
  };
}
