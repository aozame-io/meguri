/**
 * Kits: components and styles of another drawing that this one uses. The drawing holds a copy of all of them, so that its
 * file needs no other one, and takes a newer copy when it is asked to.
 */
import { NO_THING, PageId, ThingId, sure } from './brands';
import { soundThings } from './file/sound';
import type { Diagram, Page, Thing } from './model';
import { inMode } from './modes';
import { eachStyle, NO_STYLES, styledBy, type Styles } from './style';

export type Kit = {
  readonly id: string;
  readonly name: string;
  /** Holds the components with all that lies in them. It is no page of the drawing. */
  readonly page: Page;
  readonly styles: Styles;
};
/** A drawing whose components and styles others use. */
export type KitSource = {
  /** Stays the same for all versions of the kit: by it, a drawing finds the newer one. */
  readonly id: string;
  /** As it is called in the lists. */
  readonly name: string;
  readonly diagram: Diagram;
};
/** What a kit is made of, with the ids that things and styles have in the drawing that it comes from. */
export type KitParts = {
  readonly id: string;
  readonly name: string;
  readonly things: readonly Thing[];
  readonly styles: Styles;
};
/** For the ids of things and of styles. */
type IdOf = (id: string) => string;

const maybe = (id: ThingId | undefined, idOf: IdOf): ThingId | undefined =>
  id === undefined ? undefined : sure(ThingId, idOf(id));
/** The thing with other ids, for itself and for all that it names. */
function called(thing: Thing, idOf: IdOf): Thing {
  const { styled } = thing;
  const looks =
    styled && styledBy((part) => (styled[part] === undefined ? undefined : idOf(styled[part])));
  const common = {
    id: sure(ThingId, idOf(thing.id)),
    parent: maybe(thing.parent, idOf),
    copyOf: maybe(thing.copyOf, idOf),
    role: maybe(thing.role, idOf),
    styled: looks,
  };
  if (thing.kind === 'layer') return { ...thing, ...common };
  if (thing.kind === 'line')
    return {
      ...thing,
      ...common,
      from: { ...thing.from, thing: maybe(thing.from.thing, idOf) },
      to: { ...thing.to, thing: maybe(thing.to.thing, idOf) },
    };
  const { component } = thing;
  return {
    ...thing,
    ...common,
    component: component && {
      ...component,
      set: maybe(component.set, idOf),
      press: maybe(component.press, idOf),
      hover: maybe(component.hover, idOf),
    },
  };
}
const renamed = <T extends { readonly id: string }>(one: T, idOf: IdOf): T => ({
  ...one,
  id: idOf(one.id),
});
/** Each drawing has modes of its own, so a kit has the values of the one that its drawing is in. */
const calledStyles = (styles: Styles, idOf: IdOf): Styles => {
  const now = {
    ...inMode(styles, styles.mode),
    modes: undefined,
    mode: undefined,
    fonts: undefined,
  };
  return eachStyle(now, (those) => those.map((one) => renamed(one, idOf)));
};

const within = (thing: Thing, parent: ThingId | undefined): Thing => ({ ...thing, parent });

/** The kit, in which each id begins with that of the kit: nothing else in the drawing has the same one. */
export function kitOf({ id, name, things, styles }: KitParts): Kit {
  const own = sure(ThingId, `${id}/`);
  const idOf: IdOf = (one) => own + one;
  const sound = soundThings(things).filter((thing) => thing.kind !== 'layer');
  const known = new Set(sound.map((thing) => thing.id));
  const inside = sound.map((thing) => {
    const next = called(thing, idOf);
    return known.has(thing.parent ?? NO_THING) ? next : within(next, own);
  });
  const layer = {
    kind: 'layer',
    id: own,
    parent: undefined,
    text: [],
    hidden: false,
    locked: false,
    kept: undefined,
  } as const;
  const page: Page = {
    id: sure(PageId, `kit ${id}`),
    name,
    things: [layer, ...inside],
    grid: true,
    gridSize: 10,
    background: undefined,
    kept: undefined,
  };
  return { id, name, page, styles: calledStyles(styles, idOf) };
}
/** The way back, for a file. What lies in nothing else has no parent. */
export function partsOfKit({ id, name, page, styles }: Kit): KitParts {
  const own = `${id}/`;
  const idOf: IdOf = (one) => (one.startsWith(own) ? one.slice(own.length) : one);
  const things = page.things
    .filter((thing) => thing.kind !== 'layer')
    .map((thing) => {
      const next = called(thing, idOf);
      return thing.parent === own ? within(next, undefined) : next;
    });
  return { id, name, things, styles: calledStyles(styles, idOf) };
}

const together = new WeakMap<readonly Kit[], WeakMap<Styles, Styles>>();
/** The styles of the drawing and of its kits. The same drawing gives the same object. */
export function allStyles({ styles = NO_STYLES, kits }: Diagram): Styles {
  if (kits === undefined || kits.length === 0) return styles;
  const known = together.get(kits) ?? new WeakMap<Styles, Styles>();
  together.set(kits, known);
  const before = known.get(styles);
  if (before !== undefined) return before;
  const all = [styles, ...kits.map((kit) => kit.styles)];
  const next: Styles = {
    ...styles,
    colors: all.flatMap(({ colors }) => colors),
    texts: all.flatMap(({ texts }) => texts),
    lengths: all.flatMap(({ lengths = [] }) => lengths),
    words: all.flatMap(({ words = [] }) => words),
    switches: all.flatMap(({ switches = [] }) => switches),
  };
  known.set(styles, next);
  return next;
}
