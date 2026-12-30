/** How a text calls things: `Name`, `"Long name"`, `[Component]`, `(Use case)`, `:Actor:`, `() Interface`. */
import { saidIn } from './text';

export const TARGET = String.raw`(?:\[[^\][]+\]|\(\) ?(?:"[^"]*"|[\p{L}\p{N}_.]+)|\((?!\*\))[^()]+\)\/?|:[^:]+:\/?|"[^"]*"|\.?[\p{L}\p{N}_$@]+(?:(?:\.|::|-(?=[\p{L}\p{N}_]))[\p{L}\p{N}_$]+)*)`;

type Target = { readonly id: string; readonly label: string; readonly kind: string | undefined };
const KINDS: readonly (readonly [RegExp, string])[] = [
  [/^\[(?<name>.*)\]$/u, 'component'],
  [/^\(\) ?"?(?<name>[^"]*)"?$/u, 'interface'],
  [/^\((?<name>.*)\)\/?$/u, 'usecase'],
  [/^:(?<name>.*):\/?$/u, 'actor'],
];
export function targetIn(text: string): Target {
  const found = KINDS.map(([pattern, kind]) => ({
    kind,
    name: pattern.exec(text)?.groups?.['name'],
  })).find(({ name }) => name !== undefined);
  // `Class::field` is a place in the class
  const id = (found?.name ?? text.replace(/::.*$/u, ''))
    .replaceAll('"', '')
    .trim()
    .replace(/^\.(?=.)/u, '');
  return { id, label: saidIn(id), kind: found?.kind };
}
