/** What the screens remember while they are used: the styles that something on them gives another value. */
import { type ModeId, type StyleId, ThingId, sure } from '../brands';
import type { Page, Shape, Thing } from '../model';
import { inMode } from '../modes';
import { valuedIn, worthOf } from '../play/values';
import { around, familyOf } from '../shapes/place';
import { stylesIn, type Styles } from '../style';
import type { Deed, Worth } from '../trigger';
import { naming, slugOf } from './names';

type Values = Readonly<Record<string, Worth>>;
/** The mode that a drawing is in without one. */
const USUAL = 'usual';

/** The styles that have a value of their own in some mode. */
const modedIn = ({ words = [], lengths = [], switches = [], colors }: Styles): StyleId[] =>
  [...words, ...lengths, ...switches, ...colors].flatMap(({ id, modes }) =>
    modes === undefined || Object.keys(modes).length === 0 ? [] : [id],
  );
/** The styles that some deed changes. A mode changes all that have a value of their own in one. */
function changedBy(deeds: readonly Deed[], styles: Styles): ReadonlySet<StyleId> {
  const moded = deeds.some(({ does }) => does === 'mode') ? modedIn(styles) : [];
  const named = deeds.flatMap((deed) => ('style' in deed ? [deed.style] : []));
  const known = new Set(valuedIn(styles).map(({ id }) => id));
  return new Set([...named, ...moded].filter((id) => known.has(id)));
}

export function memoryOf(page: Page, styles: Styles) {
  const nameFor = naming();
  const names = new Map(
    stylesIn(styles).map(({ id, name }) => [id, nameFor(slugOf(name), 'style')]),
  );
  const nameOf = (id: StyleId): string => names.get(id) ?? 'style';
  const deeds = page.things.flatMap((thing) => (thing.kind === 'shape' ? (thing.deeds ?? []) : []));
  const live = changedBy(deeds, styles);
  const family = familyOf(page.things);
  /** A frame with a mode of its own stays in it. */
  const isFree = (thing: Thing): boolean =>
    [thing, ...around(family, thing)].every(
      (one) => one.kind !== 'shape' || one.mode === undefined,
    );
  const boundTo = (thing: Thing | undefined, part: 'words' | 'shown'): StyleId | undefined => {
    if (thing?.kind !== 'shape' && thing?.kind !== 'line') return undefined;
    const id = thing.styled?.[part];
    return id !== undefined && live.has(id) && isFree(thing) ? id : undefined;
  };
  const valuesIn = (mode: ModeId | undefined, ids: Iterable<StyleId>): Values =>
    Object.fromEntries(
      [...ids].flatMap((id) => {
        const worth = worthOf({ ...inMode(styles, mode), modes: undefined }, id);
        return worth === undefined ? [] : [[nameOf(id), worth]];
      }),
    );
  const modeNames = naming();
  const modes = new Map([
    [undefined, modeNames(USUAL)] as const,
    ...(styles.modes ?? []).map(({ id, name }) => [id, modeNames(slugOf(name), 'mode')] as const),
  ]);
  const moded = modedIn(styles).filter((id) => live.has(id));
  const hasModes = deeds.some(({ does }) => does === 'mode');
  return {
    nameOf,
    worthOf: (id: string): Worth | undefined => worthOf(styles, id),
    isLive: (id: StyleId): boolean => live.has(id),
    /** The page with all that may be shown at some time. */
    page: {
      ...page,
      things: page.things.map((thing) =>
        boundTo(thing, 'shown') === undefined || thing.kind === 'layer'
          ? thing
          : { ...thing, hidden: false },
      ),
    } satisfies Page,
    /** The name of what a shape says, where that may change. */
    wordsOf(id: string): string | undefined {
      const style = boundTo(family.byId.get(id), 'words');
      return style === undefined ? undefined : nameOf(style);
    },
    /** What a thing is seen by, and whether it is at first. */
    shownBy(id: string): { readonly name: string; readonly isSeen: boolean } | undefined {
      const style = boundTo(family.byId.get(id), 'shown');
      return style === undefined
        ? undefined
        : { name: nameOf(style), isSeen: worthOf(styles, style) === true };
    },
    /** What is remembered at first. */
    state: valuesIn(styles.mode, live),
    /** What the values are in each mode, where they can be changed. */
    modes: hasModes ? [...modes].map(([id, name]) => [name, valuesIn(id, moded)] as const) : [],
    mode: hasModes ? modes.get(styles.mode) : undefined,
    modeName: (id: ModeId | undefined): string | undefined => modes.get(id),
  };
}
export type Memory = ReturnType<typeof memoryOf>;
/** The text of a shape by itself goes by the id of that with this at the end. */
export const textIdOf = ({ id }: Shape): ThingId => sure(ThingId, `${id} text`);
