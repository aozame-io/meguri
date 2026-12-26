/** All that can be done on a screen: the moves that begin there, what its shapes do by themselves, and their links. */
import type { Scene } from '../draw/scene';
import { addressOf } from '../file/address';
import { plain } from '../model';
import type { Check, Setting, Trigger } from '../trigger';
import { nameOf, type Move, type Prototype } from './moves';

/** One of the things that happen, one after the other. */
type Act =
  | { readonly go: Move }
  | { readonly back: true }
  | { readonly visit: string }
  | { readonly set: Setting };
export type Doing = {
  /** Another one for each, and the same as long as it is there. */
  readonly key: string;
  readonly label: string;
  /** The id of the shape that it begins at: the screen itself, or one that stands on it. */
  readonly at: string;
  /** What begins it. `undefined` for a press. */
  readonly trigger: Trigger | undefined;
  readonly does: readonly Act[];
};
type Group = Pick<Doing, 'at' | 'trigger'> & { readonly acts: Act[]; readonly moves: Move[] };

/** Signs that every reader knows, for a button without a text. */
const [BACK, OTHER] = ['←', '•'] as const;

export function doingsOf(
  scene: Scene,
  prototype: Prototype,
  screen: string,
  isMet: (check: Check | undefined) => boolean,
): readonly Doing[] {
  /** What the same thing begins at the same place happens together. */
  const groups = new Map<string, Group>();
  const groupOf = (at: string, trigger: Trigger | undefined): Group => {
    const key = `${at} ${JSON.stringify(trigger ?? null)}`;
    const found = groups.get(key) ?? { at, trigger, acts: [], moves: [] };
    groups.set(key, found);
    return found;
  };
  [screen, ...prototype.inside(screen)].forEach((at) => {
    scene.placed.get(at)?.shape.deeds?.forEach((deed) => {
      if (!isMet(deed.when)) return;
      groupOf(at, deed.trigger).acts.push(deed.does === 'back' ? { back: true } : { set: deed });
    });
  });
  prototype.from(screen).forEach((move) => {
    if (isMet(move.when)) groupOf(move.at, move.trigger).moves.push(move);
  });
  [screen, ...prototype.inside(screen)].forEach((at) => {
    const address = addressOf(scene.placed.get(at)?.shape.link);
    if (address === undefined) return;
    const { moves, acts } = groupOf(at, undefined);
    // A line that begins with a press goes before the link
    if (moves.length === 0) acts.push({ visit: address });
  });
  return [...groups].flatMap(([key, { at, trigger, acts, moves }]): Doing[] => {
    // The first whose check holds, before those without one: “if the cart is empty, there, else here”
    const checked = moves.find(({ when }) => when !== undefined);
    const ways = checked === undefined ? moves : [checked];
    if (ways.length > 0)
      return ways.map((move) => ({
        key: `move ${move.line} ${move.to}`,
        label: move.label || nameOf(scene, move.to),
        at,
        trigger,
        does: [...acts, { go: move }],
      }));
    const shape = scene.placed.get(at)?.shape;
    const said = plain(shape?.text ?? []).trim() || shape?.name;
    const sign = acts.some((act) => 'back' in act) ? BACK : OTHER;
    return acts.length === 0
      ? []
      : [{ key: `deed ${key}`, label: said ?? sign, at, trigger, does: acts }];
  });
}
