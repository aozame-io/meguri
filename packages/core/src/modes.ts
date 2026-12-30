/** Modes: other values for the styles of a drawing. A frame can show all that lies in it in a mode of its own. */
import { ModeId, sure } from './brands';
import type { Page } from './model';
import { familyOf } from './shapes/place';
import { eachStyle, type AnyStyle, type ColorStyle, type Styles } from './style';

type Moded = { readonly modes?: Readonly<Record<ModeId, object>> | undefined };

const NO_MODE = sure(ModeId, '');
const known = new WeakMap<Styles, Map<string, Styles>>();
const hasModes = (styles: Styles): boolean => styles.modes !== undefined && styles.modes.length > 0;

function valuesIn<T extends Moded>({ modes, ...one }: T, mode: ModeId): Omit<T, 'modes'> {
  return { ...one, ...modes?.[mode] };
}
/** A color of a mode has a dark one of its own, or none. */
function colorIn({ modes, ...one }: ColorStyle, mode: ModeId): ColorStyle {
  const { color, dark } = modes?.[mode] ?? {};
  return color === undefined ? { ...one, dark: dark ?? one.dark } : { ...one, color, dark };
}

/** The styles with the values of a mode, or with those that they have without one. The same ones give the same object. */
export function inMode(styles: Styles, mode: ModeId = NO_MODE): Styles {
  if (!hasModes(styles)) return styles;
  const those = known.get(styles) ?? new Map<string, Styles>();
  known.set(styles, those);
  const before = those.get(mode);
  if (before !== undefined) return before;
  const { colors, texts, lengths, words, switches } = styles;
  const next: Styles = {
    ...styles,
    colors: colors.map((one) => colorIn(one, mode)),
    texts: texts.map((one) => valuesIn(one, mode)),
    lengths: lengths?.map((one) => valuesIn(one, mode)),
    words: words?.map((one) => valuesIn(one, mode)),
    switches: switches?.map((one) => valuesIn(one, mode)),
  };
  those.set(mode, next);
  return next;
}
/** The styles as they are without a mode, and in each one. */
export const inEachMode = (styles: Styles): readonly Styles[] => [
  inMode(styles, styles.mode),
  inMode(styles),
  ...(styles.modes ?? []).map(({ id }) => inMode(styles, id)),
];

/** The styles as they are for each thing of the page: in the mode of the nearest frame that has one, or in that of the drawing. */
export function modesOn(page: Page, styles: Styles): (id: string) => Styles {
  if (!hasModes(styles)) return () => styles;
  const { byId } = familyOf(page.things);
  const there = new Set(styles.modes?.map(({ id }) => id));
  const modeOf = (id: string | undefined, below: ReadonlySet<string>): ModeId | undefined => {
    const thing = byId.get(id ?? '');
    if (thing === undefined || below.has(thing.id)) return styles.mode;
    const mode = thing.kind === 'shape' ? thing.mode : undefined;
    return mode !== undefined && there.has(mode)
      ? mode
      : modeOf(thing.parent, new Set([...below, thing.id]));
  };
  return (id) => inMode(styles, modeOf(id, new Set()));
}
/** The style with other values: those that it has in the mode, if there is one. Its name is the same in all of them. */
function changed<T extends AnyStyle>(one: T, change: { name?: string }, mode?: ModeId): T {
  const { name = one.name, ...values } = change;
  if (mode === undefined || Object.keys(values).length === 0) return { ...one, ...values, name };
  return { ...one, name, modes: { ...one.modes, [mode]: { ...one.modes?.[mode], ...values } } };
}
/** The styles with other values for one of them, in the mode that the drawing is in. */
export const altered = (
  styles: Styles,
  id: string,
  change: Readonly<Record<string, unknown>> & { readonly name?: string },
): Styles =>
  eachStyle(styles, (those) =>
    those.map((one) => (one.id === id ? changed(one, change, styles.mode) : one)),
  );
