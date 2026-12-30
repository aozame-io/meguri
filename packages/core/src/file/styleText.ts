/** The look of a thing as the text that a `.drawio` file has for it, one key on each line: `fillColor=#fff2cc;`. */
import type { Thing } from '../model';
import { keptOf } from './kept';
import { readCell } from './readCell';
import { NAME, parseStyle, patchStyle } from './style';
import { elementOf } from './write';
import { withAttrs } from './xml';

const cellOf = (thing: Thing) => {
  const kept = keptOf(elementOf(thing));
  if (kept === undefined) throw new TypeError('a thing is written as a cell');
  return kept;
};
const styleOf = (thing: Thing): string => cellOf(thing).cell.attrs['style'] ?? '';

export const styleTextOf = (thing: Thing): string =>
  [...parseStyle(styleOf(thing))]
    .map(([key, value]) => (key === NAME ? `${value};` : `${key}=${value};`))
    .join('\n');

/** What the style of the thing says for one key. */
export const styleValueOf = (thing: Thing, key: string): string | undefined =>
  parseStyle(styleOf(thing)).get(key);

/** What has to change in the style of the thing for it to be that text. */
export function styleChanges(
  thing: Thing,
  text: string,
): Readonly<Record<string, string | undefined>> {
  const [before, now] = [parseStyle(styleOf(thing)), parseStyle(text)];
  return Object.fromEntries(
    [...new Set([...before.keys(), ...now.keys()])]
      .filter((key) => before.get(key) !== now.get(key))
      .map((key) => [key, now.get(key)]),
  );
}

/** The thing with some keys of its style changed. Keys that mean nothing here are kept for the file. */
export function withStyleChanges(
  thing: Thing,
  changes: Readonly<Record<string, string | undefined>>,
): Thing {
  const kept = cellOf(thing);
  const style = patchStyle(kept.cell.attrs['style'] ?? '', changes);
  const cell = withAttrs(kept.cell, { style });
  const { around } = kept;
  const after = readCell({
    cell,
    around:
      around === undefined
        ? undefined
        : {
            ...around,
            children: around.children.map((node) => (node === kept.cell ? cell : node)),
          },
  });
  // Only what the text changes: a cell does not hold all that a thing is here
  const before = new Map<string, unknown>(Object.entries(readCell(kept)));
  const now = new Map<string, unknown>(Object.entries(after));
  const changed = [...new Set([...before.keys(), ...now.keys()])].filter(
    (key) => JSON.stringify(before.get(key)) !== JSON.stringify(now.get(key)),
  );
  return { ...thing, ...Object.fromEntries(changed.map((key) => [key, now.get(key)])) };
}
