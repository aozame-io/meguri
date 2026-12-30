/**
 * Components that a press or the pointer makes another variant: all variants of a copy lie at its place, and one of them
 * is seen. What was in it before is in each of them.
 */
import { ThingId, sure } from '../brands';
import type { Measure } from '../draw/text';
import { nameOf } from '../editor/componentNames';
import type { Main } from '../editor/linking';
import { settled } from '../editor/settling';
import { kindOf } from '../editor/traits';
import { switched } from '../editor/varying';
import type { Page, Shape, Thing } from '../model';
import type { Prototype } from '../play/moves';
import { asCopies, turnsIn, type Played } from '../play/turning';
import { around, familyOf, withInner, type Family } from '../shapes/place';
import type { HAND_CUES } from '../trigger';
import { nameOfShape, naming, slugOf } from './names';

/** Shows another variant. */
export type Become = { readonly of: string; readonly is: string };
/** One of the variants at a place, and what it becomes. */
type Variant = Become & {
  readonly isFirst: boolean;
  readonly press: string | undefined;
  /** While the pointer is over it. */
  readonly over: string | undefined;
  /** When the pointer goes. */
  readonly leave: string | undefined;
};
export type Variants = ReadonlyMap<ThingId, Variant>;
/** What only the pointer does, and no press. */
export const MOUSE = { over: 'enter', leave: 'leave' } as const satisfies Record<
  string,
  (typeof HAND_CUES)[number]
>;

type Part = {
  readonly thing: Thing;
  /** What it is one of the variants of, or lies in one of. */
  readonly was: string;
  readonly variant?: Variant | undefined;
};
type State = {
  readonly main: Main;
  readonly is: string;
  readonly press: string | undefined;
  readonly over: string | undefined;
  readonly leave: string | undefined;
};

/** The same parts under other ids. What they lie in stays. */
function apart(parts: readonly Part[], is: string): Part[] {
  const ids = new Map(parts.map(({ thing: { id } }) => [id, sure(ThingId, `${id} ${is}`)]));
  const idOf = (id: ThingId | undefined): ThingId | undefined =>
    id === undefined ? undefined : (ids.get(id) ?? id);
  return parts.map(({ thing, ...part }): Part => {
    const own = { id: ids.get(thing.id) ?? thing.id, parent: idOf(thing.parent) };
    if (thing.kind !== 'line') return Object.assign(part, { thing: { ...thing, ...own } });
    const from = { ...thing.from, thing: idOf(thing.from.thing) };
    const to = { ...thing.to, thing: idOf(thing.to.thing) };
    return Object.assign(part, { thing: { ...thing, ...own, from, to } });
  });
}

/** The copies on the screens that become another variant. */
export function livingOn(diagram: Played, page: Page): ThingId[] {
  const { targetOf, originOf } = turnsIn(diagram);
  return page.things.flatMap((thing) => {
    const main = thing.kind === 'shape' ? originOf(thing) : undefined;
    return (targetOf(main, 'press') ?? targetOf(main, 'hover')) ? [thing.id] : [];
  });
}

/** What is one in a drawing with masks is one picture. */
const isMasked = (family: Family, thing: Thing): boolean =>
  around(family, thing).some(({ id }) =>
    (family.within.get(id) ?? []).some((one) => one.kind === 'shape' && one.masks === true),
  );

type Known = {
  readonly diagram: Played;
  readonly prototype: Prototype;
  readonly screens: readonly ThingId[];
  readonly measure: Measure;
};
/** The page with all variants that its screens may show. */
export function withVariants(
  asked: Page,
  { diagram, prototype, screens, measure }: Known,
): { readonly page: Page; readonly variants: Variants } {
  const { targetOf, originOf } = turnsIn(diagram);
  const seen = new Set(screens.flatMap((screen) => prototype.inside(screen)));
  const page = asCopies(asked, seen);
  /** Those that change, from the outside in, without those that lie in another one. */
  const changing = (at: Page, among: ReadonlySet<string>): ThingId[] => {
    const family = familyOf(at.things);
    const all = new Set(
      livingOn(diagram, at).filter((id) => {
        const thing = family.byId.get(id);
        return among.has(id) && thing !== undefined && !isMasked(family, thing);
      }),
    );
    return [...all].filter((id) => {
      const thing = family.byId.get(id);
      return thing !== undefined && !around(family, thing).some((one) => all.has(one.id));
    });
  };

  /** All that a copy may be, with how it goes from one to another. */
  const statesFrom = (first: Main): State[] => {
    const nameFor = naming();
    const names = new Map<string, string>();
    const called = (key: string, main: Main): string => {
      const { component } = main.shape;
      const name =
        names.get(key) ??
        nameFor(slugOf(component === undefined ? '' : kindOf(component)), 'variant');
      names.set(key, name);
      return name;
    };
    const baseOf = (main: Main): string => called(main.shape.id, main);
    const overOf = (main: Main): string | undefined => {
      const over = targetOf(main, 'hover');
      return over === undefined || over === main
        ? undefined
        : called(`${main.shape.id} over`, over);
    };
    const reached = new Set([first]);
    const states: State[] = [];
    // A set that grows while it is gone through goes on with what was added
    reached.forEach((main) => {
      const [is, overIs, over] = [baseOf(main), overOf(main), targetOf(main, 'hover')];
      const press = targetOf(main, 'press');
      const next = targetOf(over, 'press') ?? press;
      [press, next].forEach((one) => {
        if (one !== undefined) reached.add(one);
      });
      const pressed = press === undefined || press === main ? undefined : baseOf(press);
      states.push({ main, is, press: pressed, over: overIs, leave: undefined });
      if (over === undefined || overIs === undefined) return;
      states.push({
        main: over,
        is: overIs,
        press: next === undefined || next === main ? undefined : (overOf(next) ?? baseOf(next)),
        over: undefined,
        leave: is,
      });
    });
    return states;
  };

  const placeName = naming();
  const places = new Map<string, string>();
  const allOf = (at: Page, id: ThingId): Part[] => {
    const copy = at.things.find((thing) => thing.id === id);
    const from = copy === undefined ? undefined : originOf(copy);
    if (copy?.kind !== 'shape' || from === undefined) return [];
    const called = copy.name ?? nameOf(from) ?? nameOfShape(copy);
    // The same one in the variants of something around it goes with this one
    const key = `${id} ${from.shape.id}`;
    const of = places.get(key) ?? placeName(slugOf(called), 'variants');
    places.set(key, of);
    return statesFrom(from).flatMap(({ main, is, press, over, leave }, i) => {
      const own =
        main === from ? at : settled(at, switched(at, id, { diagram, from, to: main }), measure);
      const inside = withInner(familyOf(own.things), [id]);
      const variant: Variant = { of, is, press, over, leave, isFirst: i === 0 };
      const parts = partsOf(own, inside, new Set([...inside].filter((one) => one !== id))).map(
        (part): Part => {
          if (part.thing.id !== id || part.thing.kind !== 'shape') return part;
          const thing: Shape = { ...part.thing, name: `${called} ${is}` };
          return { thing, was: id, variant };
        },
      );
      return i === 0 ? parts : apart(parts, is);
    });
  };
  /** The things of a page, with those that change as all that they may be. */
  const partsOf = (at: Page, some: ReadonlySet<string>, among: ReadonlySet<string>): Part[] => {
    const family = familyOf(at.things);
    const living = new Set(changing(at, among));
    const within = withInner(family, living);
    return at.things.flatMap((thing): Part[] => {
      if (!some.has(thing.id)) return [];
      if (living.has(thing.id)) return allOf(at, thing.id);
      return within.has(thing.id) ? [] : [{ thing, was: thing.id }];
    });
  };

  const parts = partsOf(page, new Set(page.things.map(({ id }) => id)), seen);
  const twins = Map.groupBy(
    parts.filter(({ thing, was }) => thing.id !== was),
    ({ was }) => was,
  );
  // What leads on from one leads on from all of them
  const starts = new Map(
    screens.flatMap((screen) => prototype.from(screen).map(({ line, at }) => [line, at])),
  );
  const lines = parts.flatMap(({ thing }): Thing[] => {
    const at = starts.get(thing.id);
    if (thing.kind !== 'line' || at === undefined) return [];
    return (twins.get(at) ?? []).flatMap(({ thing: { id } }): Thing[] => {
      const end = (one: typeof thing.from): typeof thing.from =>
        one.thing === at ? { ...one, thing: id } : one;
      return [
        {
          ...thing,
          id: sure(ThingId, `${thing.id} ${id}`),
          from: end(thing.from),
          to: end(thing.to),
        },
      ];
    });
  });
  return {
    page: { ...page, things: [...parts.map(({ thing }) => thing), ...lines] },
    variants: new Map(
      parts.flatMap(({ thing, variant }) =>
        variant === undefined ? [] : [[thing.id, variant] as const],
      ),
    ),
  };
}
