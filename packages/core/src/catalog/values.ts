/** The props of a part of a catalog, as a drawing keeps them and as the address of a story takes them. */
export type PropValue = string | number | boolean;
export type Props = Readonly<Record<string, PropValue>>;

export const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const isPropValue = (value: unknown): value is PropValue =>
  typeof value === 'string' ||
  typeof value === 'boolean' ||
  (typeof value === 'number' && Number.isFinite(value));

/** What is no value for a prop is left out: the text comes from a file. */
export function propsFrom(text: string | undefined): Props {
  if (text === undefined) return {};
  try {
    const read: unknown = JSON.parse(text);
    return Object.fromEntries(
      Object.entries(isRecord(read) ? read : {}).flatMap(([name, value]) =>
        isPropValue(value) ? [[name, value]] : [],
      ),
    );
  } catch {
    return {};
  }
}
/** The same props give the same text, in whatever order they were set. */
export function propsText(props: Props): string | undefined {
  const entries = Object.entries(props).toSorted(([a], [b]) => (a < b ? -1 : 1));
  return entries.length === 0 ? undefined : JSON.stringify(Object.fromEntries(entries));
}

const PLAIN = /^[\w -]*$/u;
const TEXT = /^[\p{L}\p{M}\p{N} _\-\u3000、。，．・「」『』【】〜～…！？（）]*$/u;
const NUMBER = /^-?\d+(?:\.\d+)?$/u;
const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu;

/**
 * Whether the address of a story can say it. A catalog drops every other text, so that a link cannot bring in code: it
 * takes letters and digits of all languages, spaces, `-`, `_`, the marks of Chinese and Japanese sentences, and colors.
 */
export const fitsAddress = (value: PropValue): boolean =>
  TEXT.test(String(value)) || isNarrow(value);
/** Whether a catalog takes it that was made with Soroe before 0.1.0-alpha.10: from Latin letters only. */
export const isNarrow = (value: PropValue): boolean =>
  typeof value !== 'string' || PLAIN.test(value) || NUMBER.test(value) || HEX.test(value);

const written = (value: PropValue): string => {
  if (typeof value === 'boolean') return `!${String(value)}`;
  if (typeof value === 'string' && HEX.test(value)) return `!hex(${value.slice(1)})`;
  return encodeURIComponent(String(value));
};
/** The `args=` of the address: `label:Add%20to%20cart;disabled:!true`. */
export const argsOf = (props: Props): string =>
  Object.entries(props)
    .filter(([name, value]) => name !== '' && PLAIN.test(name) && fitsAddress(value))
    .map(([name, value]) => `${encodeURIComponent(name)}:${written(value)}`)
    .join(';');
