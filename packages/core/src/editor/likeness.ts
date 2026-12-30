/** Makes one copy like its component: what differs between the component before and now is changed in the copy. */
import { NO_THING, type ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { newId } from '../id';
import type { Page, Shape, Thing } from '../model';
import { familyOf, withInner, type Family } from '../shapes/place';
import { anchoredBox } from './anchors';
import { patched, removed } from './edits';
import type { Main } from './linking';
import { stackAround } from './stackParts';

type Step = {
  /** The component as it was. */
  readonly old: Main;
  readonly main: Main;
  /** Also takes away what the copy has of its own. */
  readonly whole?: boolean;
};
/** The thing in the copy that stands for one in the component. */
type TwinOf = (id: ThingId | undefined) => ThingId | undefined;

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);
const partsOf = (value: unknown): Map<string, unknown> =>
  new Map<string, unknown>(
    typeof value === 'object' && value !== null ? Object.entries(value) : [],
  );

/** What every thing has for itself. */
const OWN = new Set([
  'id',
  'kind',
  'kept',
  'copyOf',
  'component',
  'box',
  'look',
  'textLook',
  'styled',
  'role',
  'asks',
  'exports',
  'ready',
  'note',
]);
/** What a copy has for itself, wherever its component stands. */
const PLACE = new Set(['name', 'parent', 'placed', 'rotation', 'hidden', 'locked']);

/** The value that a copy has after its component went from `was` to `is`. */
const taken = (own: unknown, was: unknown, is: unknown, whole: boolean): unknown =>
  !same(own, is) && (whole || (!same(was, is) && same(own, was))) ? is : own;

function mixed<T extends object>(
  own: T,
  [was, is]: readonly [object, object],
  whole: boolean,
  leaves: (name: string) => boolean = () => false,
): T {
  const [mine, before, now] = [partsOf(own), partsOf(was), partsOf(is)];
  const changes = [...new Set([...before.keys(), ...now.keys()])].flatMap(
    (name): [string, unknown][] => {
      if (leaves(name)) return [];
      const next = taken(mine.get(name), before.get(name), now.get(name), whole);
      return next === mine.get(name) ? [] : [[name, next]];
    },
  );
  return changes.length === 0 ? own : { ...own, ...Object.fromEntries<unknown>(changes) };
}

/** The thing with its ties inside the copy instead of the component. */
function tied(thing: Thing, twinOf: TwinOf): Thing {
  const parent = twinOf(thing.parent);
  if (thing.kind !== 'line') return { ...thing, parent };
  return {
    ...thing,
    parent,
    from: { ...thing.from, thing: twinOf(thing.from.thing) },
    to: { ...thing.to, thing: twinOf(thing.to.thing) },
  };
}

/** Sides that go by the content, and places in a stack, are found again when the page is put in order. */
const findsOwn =
  (piece: Shape, family: Family, original: Shape, isRoot: boolean) =>
  (name: string): boolean => {
    if (name === 'width' || name === 'height') return piece.sizing?.[name] !== undefined;
    return isRoot || stackAround(family, original) !== undefined;
  };

/** Where a shape of the component is in the copy, before and now: a copy of another size holds things to its own sides. */
type PlacesOf = (id: ThingId, was: Shape, is: Shape) => readonly [Box, Box];
/** The same where the difference is only one of counting. */
const near = (box: Box, own: Box): Box => {
  const at = (name: 'x' | 'y' | 'width' | 'height'): number =>
    Math.abs(box[name] - own[name]) < 1e-6 ? own[name] : box[name];
  return { x: at('x'), y: at('y'), width: at('width'), height: at('height') };
};

function followedPiece(
  piece: Thing,
  [was, is]: readonly [Thing, Thing],
  { main, whole = false }: Step,
  twinOf: TwinOf,
  placesOf: PlacesOf,
): Thing {
  if (piece.kind !== is.kind || was.kind !== is.kind) return piece;
  const isRoot = is.id === main.shape.id;
  const ways = [tied(was, twinOf), tied(is, twinOf)] as const;
  const next = mixed(piece, ways, whole, (name) => OWN.has(name) || (isRoot && PLACE.has(name)));
  if (next.kind === 'layer' || was.kind === 'layer' || is.kind === 'layer') return next;
  const look = mixed(next.look, [was.look, is.look], whole);
  const textLook = mixed(next.textLook, [was.textLook, is.textLook], whole);
  const own = next.styled ?? {};
  const styled = mixed(own, [was.styled ?? {}, is.styled ?? {}], whole);
  const drawn =
    look === next.look && textLook === next.textLook && styled === own
      ? next
      : { ...next, look, textLook, styled };
  if (drawn.kind !== 'shape' || was.kind !== 'shape' || is.kind !== 'shape') return drawn;
  const leaves = findsOwn(drawn, main.family, is, isRoot);
  const box = mixed(drawn.box, placesOf(piece.id, was, is), whole, leaves);
  return box === drawn.box ? drawn : { ...drawn, box };
}

/** The things of the page with those of the copy in the order that they have in the component. */
function reordered(things: readonly Thing[], inside: ReadonlySet<ThingId>, main: Main): Thing[] {
  const rank = new Map(main.things.map(({ id }, i) => [id, i]));
  const rankOf = ({ id, copyOf = NO_THING }: Thing): number =>
    inside.has(id) ? (rank.get(copyOf) ?? -1) : -1;
  const sorted = things
    .filter((thing) => rankOf(thing) > 0)
    .toSorted((a, b) => rankOf(a) - rankOf(b));
  let at = 0;
  return things.map((thing) => {
    if (rankOf(thing) <= 0) return thing;
    const next = sorted[at];
    at += 1;
    return next ?? thing;
  });
}
const orderIn = ({ things }: Main, other: Main): ThingId[] =>
  things.flatMap(({ id }) => (other.ids.has(id) ? [id] : []));

const boxOf = (thing: Thing | undefined): Box | undefined =>
  thing?.kind === 'shape' ? thing.box : undefined;

/** What lies in a place of the component that copies fill themselves: that is only what they begin with. */
function filling({ family, things }: Main): ReadonlySet<ThingId> {
  const slots = things.filter(({ asks }) => asks?.slot === true).map(({ id }) => id);
  if (slots.length === 0) return NOTHING;
  return new Set([...withInner(family, slots)].filter((id) => !slots.includes(id)));
}
const NOTHING: ReadonlySet<ThingId> = new Set();

/** The page with the copy of that id made like its component. */
export function alike(page: Page, id: ThingId, step: Step): Page {
  const { old, main, whole = false } = step;
  const inside = withInner(familyOf(page.things), [id]);
  const free = whole ? NOTHING : new Set([...filling(old), ...filling(main)]);
  const pieces = page.things.filter(
    (thing) =>
      thing.id === id ||
      (inside.has(thing.id) &&
        (old.ids.has(thing.copyOf ?? NO_THING) || main.ids.has(thing.copyOf ?? NO_THING))),
  );
  const root = pieces.find((piece) => piece.id === id);
  if (root === undefined) return page;
  const twins = new Map([
    ...pieces.map((piece): [ThingId, ThingId] => [piece.copyOf ?? NO_THING, piece.id]),
    [main.shape.id, id],
  ]);
  // What the copy does without was taken out of it, and only comes back when it is asked for
  const missing = new Map(
    main.things
      .filter(
        (thing) => !twins.has(thing.id) && !free.has(thing.id) && (whole || !old.ids.has(thing.id)),
      )
      .map((thing) => [thing.id, thing]),
  );
  const hasHome = (thing: Thing): boolean => {
    const { parent = NO_THING } = thing;
    const outer = missing.get(parent);
    return outer === undefined ? twins.has(parent) : hasHome(outer);
  };
  const added = [...missing.values()].filter(hasHome);
  const fresh = new Map(added.map((thing) => [thing.id, newId()]));
  const twinOf: TwinOf = (one) =>
    one === undefined ? undefined : (twins.get(one) ?? fresh.get(one));

  const originals = new Map(main.things.map((thing) => [thing.id, thing]));
  const before = new Map(old.things.map((thing) => [thing.id, thing]));
  const own = new Set(pieces.map((piece) => piece.id));
  // Made like it in everything, the copy does without what was put into it
  const gone = whole ? [...inside].filter((one) => !own.has(one)) : [];
  const here = new Map(pieces.map((piece) => [piece.id, piece]));
  const followed = new Map<string, Thing>();
  /** What it lies in comes first: that says how large the copy is there. */
  const follow = (piece: Thing): Thing => {
    const known = followed.get(piece.id);
    if (known !== undefined) return known;
    const from = piece.id === id ? main.shape.id : (piece.copyOf ?? NO_THING);
    if (free.has(from)) return piece;
    const original = originals.get(from);
    const next =
      original === undefined
        ? piece
        : followedPiece(piece, [before.get(from) ?? original, original], step, twinOf, placesOf);
    if (original === undefined) gone.push(piece.id);
    followed.set(piece.id, next);
    return next;
  };
  const placesOf: PlacesOf = (one, was, is) => {
    const piece = here.get(one);
    const outer = one === id ? undefined : here.get(piece?.parent ?? NO_THING);
    const [last, now] = [boxOf(outer), outer && boxOf(follow(outer))];
    if (last === undefined || now === undefined) return [was.box, is.box];
    const known = boxOf(piece) ?? is.box;
    const [from, to] = [
      before.get(was.parent ?? NO_THING),
      originals.get(is.parent ?? NO_THING),
    ].map(boxOf);
    return [
      from === undefined ? was.box : near(anchoredBox(was, from, last), known),
      to === undefined ? is.box : near(anchoredBox(is, to, now), known),
    ];
  };
  let next = patched(page, here.keys(), follow);
  const sizes = new Map<string, Box | undefined>();
  /** How large something of the component is in the copy. */
  const boxIn = (one: ThingId | undefined): Box | undefined => {
    const twin = twins.get(one ?? NO_THING);
    if (twin !== undefined) return boxOf(followed.get(twin));
    if (one === undefined || sizes.has(one)) return sizes.get(one ?? '');
    const thing = missing.get(one);
    if (thing?.kind !== 'shape') return undefined;
    const [from, to] = [boxOf(originals.get(thing.parent ?? NO_THING)), boxIn(thing.parent)];
    const box = from && to ? anchoredBox(thing, from, to) : thing.box;
    sizes.set(one, box);
    return box;
  };
  const copied = (thing: Thing): Thing => {
    const common = { id: fresh.get(thing.id) ?? newId(), copyOf: thing.id, role: undefined };
    const piece = tied(thing, twinOf);
    return piece.kind === 'shape'
      ? {
          ...piece,
          ...common,
          component: undefined,
          exports: undefined,
          ready: undefined,
          note: undefined,
          box: boxIn(thing.id) ?? piece.box,
        }
      : { ...piece, ...common };
  };
  const news = added.map(copied);
  if (news.length > 0) {
    const last = next.things.findLastIndex((thing) => inside.has(thing.id)) + 1;
    next = {
      ...next,
      things: [...next.things.slice(0, last), ...news, ...next.things.slice(last)],
    };
  }
  // First what lay in it goes where it goes in the component
  next = removed(next, gone);
  const isMoved = !same(orderIn(old, main), orderIn(main, old));
  if (news.length === 0 && !isMoved && !whole) return next;
  const all = withInner(familyOf(next.things), [id]);
  const things = reordered(next.things, all, main);
  return things.every((thing, i) => thing === next.things[i]) ? next : { ...next, things };
}
