/** The styles as variables while the screens are tried: words, numbers, switches, colors and the mode that they are in. */
import type { StyleId } from '../brands';
import { altered, inMode } from '../modes';
import type { Styles } from '../style';
import { workedOut } from '../term';
import type { Check, Setting, Worth } from '../trigger';

/** The styles that can be such variables: all but those of texts. */
export const valuedIn = ({
  words = [],
  lengths = [],
  switches = [],
  colors,
}: Styles): readonly { readonly id: StyleId; readonly name: string }[] => [
  ...words,
  ...switches,
  ...lengths,
  ...colors,
];
/** What a style is now; nothing for one that is gone, and for that of a text. */
export function worthOf(styles: Styles, id: string): Worth | undefined {
  const { words = [], lengths = [], switches = [], colors } = inMode(styles, styles.mode);
  return (
    words.find((one) => one.id === id)?.words ??
    lengths.find((one) => one.id === id)?.length ??
    switches.find((one) => one.id === id)?.on ??
    colors.find((one) => one.id === id)?.color
  );
}

/** Whether a check holds. Without one, and for a style that is gone, it does. */
export function isMet(styles: Styles, check: Check | undefined): boolean {
  if (check === undefined) return true;
  if ('term' in check) return workedOut(check.term, (id) => worthOf(styles, id)) !== false;
  const { style, how, than } = check;
  const now = worthOf(styles, style);
  if (now === undefined) return true;
  if (how === 'is') return now === than;
  if (how === 'isNot') return now !== than;
  if (typeof now !== 'number' || typeof than !== 'number') return false;
  return how === 'more' ? now > than : now < than;
}

const COLOR = /^#[\da-f]{6}(?:[\da-f]{2})?$/iu;
function put(styles: Styles, id: string, to: Worth): Styles {
  const now = worthOf(styles, id);
  // What is of another kind would leave a style that is none
  if (now === to || typeof now !== typeof to) return styles;
  if (typeof to === 'number') return altered(styles, id, { length: Math.max(0, to) });
  if (typeof to === 'boolean') return altered(styles, id, { on: to });
  const isColor = styles.colors.some((one) => one.id === id);
  return altered(styles, id, isColor ? { color: to } : { words: to });
}

/** The styles after something was done to them: the same ones when nothing changes. */
export function withSetting(styles: Styles, setting: Setting): Styles {
  const { does } = setting;
  if (does === 'mode') {
    const { mode } = setting;
    const isThere = mode === undefined || styles.modes?.some(({ id }) => id === mode) === true;
    return isThere && mode !== styles.mode ? { ...styles, mode } : styles;
  }
  if (does === 'set') return put(styles, setting.style, setting.to);
  if (does === 'work') {
    const to = workedOut(setting.term, (id) => worthOf(styles, id));
    const isColor = styles.colors.some(({ id }) => id === setting.style);
    // Other words than those of a color would leave none
    if (to === undefined || (isColor && !COLOR.test(String(to)))) return styles;
    return put(styles, setting.style, to);
  }
  const now = worthOf(styles, setting.style);
  if (does === 'turn') return typeof now === 'boolean' ? put(styles, setting.style, !now) : styles;
  // 0.1 and 0.2 are 0.3, also where a shape says the number
  return typeof now === 'number'
    ? put(styles, setting.style, Number((now + setting.by).toFixed(6)))
    : styles;
}
