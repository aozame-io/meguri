/** What happens on the screens of a page, with the checks that are only answered while it is used. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import { choiceOf, groupsOn, labelAt, type Act } from '../play/doings';
import { nameOf, type Move, type Prototype } from '../play/moves';
import { isMet } from '../play/values';
import type { Styles } from '../style';
import { stylesInTerm } from '../term';
import type { Check, Trigger } from '../trigger';
import type { Memory } from './memory';
import { MOUSE, type Become, type Variants } from './variants';

/** Something that happens if a check holds, or in any case. */
type Step<T> = { readonly does: T; readonly when: Check | undefined };
const isAsked = ({ when }: Step<Move>): boolean => when !== undefined;
type SiteWay = Step<Move> & {
  /** What it is called where it has to be chosen. */
  readonly choice: string;
};
export type SiteAct = Act | { readonly become: Become };
export type Happening = {
  readonly at: string;
  readonly label: string;
  /** `undefined` for a press. */
  readonly trigger: Trigger | undefined;
  readonly steps: readonly Step<SiteAct>[];
  /** It only shows that the pointer is over it: nothing that somebody has to be told of. */
  readonly isQuiet?: boolean | undefined;
  /** The first of them whose check holds is gone. Of several at the end without a check, whoever presses takes one. */
  readonly ways: readonly SiteWay[];
};
/** Whether a press on it asks which way to go. */
export const isChoice = ({ ways }: Happening): boolean =>
  ways.filter((one) => !isAsked(one)).length > 1;
const pressOf = (some: readonly Happening[], at: string): Happening | undefined =>
  some.find((one) => one.at === at && one.trigger === undefined);
/** Gives what happens on a screen. */
export type Happenings = (screen: ThingId) => readonly Happening[];

type Known = {
  readonly scene: Scene;
  readonly prototype: Prototype;
  readonly styles: Styles;
  readonly memory: Memory;
  readonly variants: Variants;
};
export function happeningsOf({ scene, prototype, styles, memory, variants }: Known): Happenings {
  /** A check of what never changes is answered already. */
  const step = <T>(does: T, when: Check | undefined): Step<T>[] => {
    const asked = when === undefined ? [] : 'term' in when ? stylesInTerm(when.term) : [when.style];
    if (asked.some(memory.isLive)) return [{ does, when }];
    return isMet(styles, when) ? [{ does, when: undefined }] : [];
  };
  const isUseful = (act: Act): boolean =>
    !('set' in act) || !('style' in act.set) || memory.isLive(act.set.style);
  /** What makes the components on a screen other variants. */
  const turnsOn = (screen: ThingId): Happening[] =>
    prototype.inside(screen).flatMap((at) => {
      const variant = variants.get(at);
      if (variant === undefined) return [];
      const { of, press, over, leave } = variant;
      const turn = (is: string | undefined, on?: 'enter' | 'leave'): Happening[] => {
        if (is === undefined) return [];
        const trigger = on && { on };
        const steps = [{ does: { become: { of, is } }, when: undefined }];
        const label = labelAt(scene, at, []);
        return [{ at, label, trigger, steps, ways: [], isQuiet: on !== undefined }];
      };
      return [turn(press), turn(over, MOUSE.over), turn(leave, MOUSE.leave)].flat();
    });
  const ownOn = (screen: ThingId): Happening[] =>
    groupsOn(scene, prototype, screen).flatMap((group): Happening[] => {
      const { at, trigger, visit } = group;
      const moves = group.moves.flatMap((move) =>
        step(move, move.when).map(({ does, when }): SiteWay => ({
          does,
          when,
          choice: choiceOf(scene, move),
        })),
      );
      const free = moves.filter((one) => !isAsked(one));
      // Only somebody who presses can be asked for the way
      const ways = [...moves.filter(isAsked), ...(trigger === undefined ? free : free.slice(0, 1))];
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
          : (free.length > 1 && nameOf(scene, at)) ||
            first.does.label ||
            nameOf(scene, first.does.to);
      return [{ at, label, trigger, steps, ways }];
    });
  return (screen) => {
    const turns = turnsOn(screen);
    const own = ownOn(screen);
    // A press that also does something else is one press
    return [
      ...turns.filter(({ at, trigger }) => trigger !== undefined || !pressOf(own, at)),
      ...own.flatMap((one) => {
        const turn = one.trigger === undefined ? pressOf(turns, one.at) : undefined;
        return turn === undefined
          ? [one]
          : [{ ...one, label: turn.label, steps: [...turn.steps, ...one.steps] }];
      }),
    ];
  };
}
