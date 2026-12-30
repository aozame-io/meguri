/** All that can be done on a screen: the moves that begin there, what its shapes do by themselves, and their links. */
import { ThingId, sure, type Address } from '../brands';
import type { Scene } from '../draw/scene';
import { addressOf } from '../file/address';
import { plain } from '../model';
import type { Check, Deed, FilmAct, Setting, Trigger } from '../trigger';
import { nameOf, type Move, type Prototype } from './moves';
import { saidBy } from './saying';

/** One of the things that happen, one after the other. */
export type Act =
  | { readonly go: Move }
  | { readonly back: true }
  | { readonly visit: Address }
  | { readonly set: Setting }
  | { readonly film: FilmAct };
export type Doing = {
  /** Another one for each, and the same as long as it is there. */
  readonly key: string;
  readonly label: string;
  /** The id of the shape that it begins at: the screen itself, or one that stands on it. */
  readonly at: ThingId;
  /** What begins it. `undefined` for a press. */
  readonly trigger: Trigger | undefined;
  readonly does: readonly Act[];
};
type Deeds = { readonly act: Act; readonly when: Check | undefined };
/** What the same thing begins at the same place happens together. */
export type Group = Pick<Doing, 'at' | 'trigger'> & {
  readonly acts: readonly Deeds[];
  readonly moves: readonly Move[];
  /** Where the link of the shape leads. A line that begins with a press goes before it. */
  readonly visit: Address | undefined;
};

/** Signs that every reader knows, for a button without a text. */
const [BACK, OTHER] = ['←', '•'] as const;

const actOf = (deed: Deed): Act => {
  if (deed.does === 'back') return { back: true };
  return deed.does === 'film' ? { film: deed } : { set: deed };
};
/** What a way is called among several that begin at one place: when it leads there, what is done, or else where it leads. */
export function choiceOf(scene: Scene, { line, to }: Move): string {
  const { does, when } = saidBy(scene.lines.get(sure(ThingId, line))?.line.text ?? []);
  return when || does || nameOf(scene, to);
}

/** All that may happen on a screen, whether or not the checks hold. */
export function groupsOn(scene: Scene, prototype: Prototype, screen: ThingId): readonly Group[] {
  type Open = Pick<Group, 'at' | 'trigger'> & {
    acts: Deeds[];
    moves: Move[];
    visit: Address | undefined;
  };
  const groups = new Map<string, Open>();
  const groupOf = (at: ThingId, trigger: Trigger | undefined): Open => {
    const key = `${at} ${JSON.stringify(trigger ?? null)}`;
    const found = groups.get(key) ?? { at, trigger, acts: [], moves: [], visit: undefined };
    groups.set(key, found);
    return found;
  };
  const inside = [screen, ...prototype.inside(screen)];
  inside.forEach((at) => {
    scene.placed.get(at)?.shape.deeds?.forEach((deed) => {
      const act = actOf(deed);
      groupOf(at, deed.trigger).acts.push({ act, when: deed.when });
    });
  });
  prototype.from(screen).forEach((move) => {
    groupOf(move.at, move.trigger).moves.push(move);
  });
  inside.forEach((at) => {
    const address = addressOf(scene.placed.get(at)?.shape.link);
    if (address !== undefined) groupOf(at, undefined).visit = address;
  });
  return [...groups.values()];
}

/** What a place is called at which something happens that leads nowhere. */
export function labelAt(scene: Scene, at: ThingId, acts: readonly Act[]): string {
  const shape = scene.placed.get(at)?.shape;
  const said = plain(shape?.text ?? []).trim() || shape?.name;
  return said ?? (acts.some((act) => 'back' in act) ? BACK : OTHER);
}

export function doingsOf(
  scene: Scene,
  prototype: Prototype,
  screen: ThingId,
  isMet: (check: Check | undefined) => boolean,
): readonly Doing[] {
  return groupsOn(scene, prototype, screen).flatMap((group): Doing[] => {
    const { at, trigger, visit } = group;
    const moves = group.moves.filter(({ when }) => isMet(when));
    const acts = [
      ...group.acts.flatMap(({ act, when }) => (isMet(when) ? [act] : [])),
      ...(visit === undefined || moves.length > 0 ? [] : [{ visit }]),
    ];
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
    const key = `deed ${at} ${JSON.stringify(trigger ?? null)}`;
    return acts.length === 0
      ? []
      : [{ key, label: labelAt(scene, at, acts), at, trigger, does: acts }];
  });
}
