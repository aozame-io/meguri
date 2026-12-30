/** What happens on the screens of a page, with the checks that are only answered while it is used. */
import type { Scene } from '../draw/scene';
import { groupsOn, labelAt, type Act } from '../play/doings';
import { nameOf, type Move, type Prototype } from '../play/moves';
import { isMet } from '../play/values';
import type { Styles } from '../style';
import type { Check, Trigger } from '../trigger';
import type { Memory } from './memory';

/** Something that happens if a check holds, or in any case. */
type Step<T> = { readonly does: T; readonly when: Check | undefined };
const isAsked = ({ when }: Step<Move>): boolean => when !== undefined;
export type Happening = {
  readonly at: string;
  readonly label: string;
  /** `undefined` for a press. */
  readonly trigger: Trigger | undefined;
  readonly steps: readonly Step<Act>[];
  /** The first of them whose check holds is gone. */
  readonly ways: readonly Step<Move>[];
};
/** Gives what happens on a screen. */
export type Happenings = (screen: string) => readonly Happening[];

type Known = {
  readonly scene: Scene;
  readonly prototype: Prototype;
  readonly styles: Styles;
  readonly memory: Memory;
};
export function happeningsOf({ scene, prototype, styles, memory }: Known): Happenings {
  /** A check of what never changes is answered already. */
  const step = <T>(does: T, when: Check | undefined): Step<T>[] => {
    if (when !== undefined && memory.isLive(when.style)) return [{ does, when }];
    return isMet(styles, when) ? [{ does, when: undefined }] : [];
  };
  const isUseful = (act: Act): boolean =>
    !('set' in act) || !('style' in act.set) || memory.isLive(act.set.style);
  return (screen) =>
    groupsOn(scene, prototype, screen).flatMap((group): Happening[] => {
      const { at, trigger, visit } = group;
      const moves = group.moves.flatMap((move) => step(move, move.when));
      const all = [...moves.filter(isAsked), ...moves.filter((one) => !isAsked(one))];
      const last = all.findIndex(({ when }) => when === undefined);
      const ways = last === -1 ? all : all.slice(0, last + 1);
      const steps = [
        ...group.acts
          .filter(({ act }) => isUseful(act))
          .flatMap(({ act, when }) => step(act, when)),
        ...(visit === undefined || ways.length > 0 ? [] : step({ visit }, undefined)),
      ];
      const [first] = ways;
      if (first === undefined && steps.length === 0) return [];
      const label =
        first === undefined
          ? labelAt(
              scene,
              at,
              steps.map(({ does }) => does),
            )
          : first.does.label || nameOf(scene, first.does.to);
      return [{ at, label, trigger, steps, ways }];
    });
}
