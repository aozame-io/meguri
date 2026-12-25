/** How the parts look: what a style sheet says to a browser, for a drawing that no browser paints. */
import type { Rule } from './talk';

export type { Rule } from './talk';

/** Classes and attributes, one in the other. The window knows no others, and what they would say is not for it. */
const KNOWN = /^(?:(?:\.[\w-]+|\[[\w-]+(?:="[^"]*")?\])+\s*)+$/u;
const FONT = /^(?<weight>\w+)\s+(?<size>[\d.]+)px(?:\/\S+)?\s+(?<family>.+)$/u;

/** `font: 600 11px/1 system-ui` as the parts of it. */
function spelled(name: string, value: string): [string, string][] {
  const { weight, size, family } = (name === 'font' ? FONT.exec(value)?.groups : undefined) ?? {};
  return weight === undefined || size === undefined || family === undefined
    ? [[name, value]]
    : [
        ['font-weight', weight],
        ['font-size', size],
        ['font-family', family],
      ];
}

export function rulesIn(css: string): Rule[] {
  const plain = css.replaceAll(/\/\*[\s\S]*?\*\//gu, '');
  const blocks = [...plain.matchAll(/(?<on>[^{};]+)\{(?<inside>[^{}]*)\}/gu)].map(({ groups }) => ({
    on: (groups?.['on'] ?? '').split(',').map((one) => one.trim()),
    set: (groups?.['inside'] ?? '').split(';').flatMap((line): [string, string][] => {
      const colon = line.indexOf(':');
      return colon === -1
        ? []
        : [
            [
              line.slice(0, colon).trim(),
              line
                .slice(colon + 1)
                .replaceAll(/\s+/gu, ' ')
                .trim(),
            ],
          ];
    }),
  }));
  // A name stands for the same wherever stage.css gives it a value
  const named = new Map(blocks.flatMap(({ set }) => set.filter(([name]) => name.startsWith('--'))));
  const filled = (value: string): string =>
    value.replaceAll(
      /var\((?<name>--[\w-]+)\)/gu,
      (whole, name: string) => named.get(name) ?? whole,
    );
  return blocks.flatMap(({ on, set }) => {
    const own = set
      .filter(([name]) => !name.startsWith('--'))
      .flatMap(([name, value]) => spelled(name, filled(value)));
    if (own.length === 0) return [];
    return on
      .filter((one) => KNOWN.test(one))
      .map((one) => ({ on: one, set: Object.fromEntries(own) }));
  });
}
