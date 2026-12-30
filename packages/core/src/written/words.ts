/** What the kinds of Mermaid text have in common: how a label is written, and looks. */
import { NO_COLOR, type Color } from '../brands';
import { colorOf } from '../file/color';
import type { SketchLook } from './sketch';

const ENTITIES: Readonly<Record<string, string>> = {
  quot: '"',
  amp: '&',
  lt: '<',
  gt: '>',
  apos: "'",
  nbsp: ' ',
  infin: '∞',
  num: '#',
  ...Object.fromEntries(
    'colon : semi ; comma , period . excl ! quest ? dollar $ percnt % ast * plus + equals = commat @ lowbar _ grave ` lpar ( rpar ) lsqb [ rsqb ] lbrack [ rbrack ] lcub { rcub } lbrace { rbrace } sol / bsol \\ vert | verbar | hat ^ copy © reg ® trade ™ sect § para ¶ deg ° micro µ middot · bull • hellip … ndash – mdash — lsquo ‘ rsquo ’ ldquo “ rdquo ” laquo « raquo » times × divide ÷ plusmn ± minus − ne ≠ le ≤ ge ≥ asymp ≈ sum ∑ radic √ euro € pound £ yen ¥ cent ¢ larr ← uarr ↑ rarr → darr ↓ harr ↔ lArr ⇐ rArr ⇒ hArr ⇔ hearts ♥ spades ♠ clubs ♣ diams ♦ star ☆ starf ★ check ✓ cross ✗ alpha α beta β gamma γ delta δ lambda λ mu μ pi π sigma σ omega ω'
      .matchAll(/(\S+) (\S+)/gu)
      .map(([, name = '', sign]) => [name, sign]),
  ),
};
const charOf = (code: number): string | undefined =>
  code > 0 && code <= 0x10_ff_ff ? String.fromCodePoint(code) : undefined;

/** A label as it is read by a person: `<br>` and `\n` are line breaks, `#35;` and `&amp;` are signs. */
export function labelOf(text: string): string {
  const inner = /^"(?<quoted>[\s\S]*)"$/u.exec(text.trim())?.groups?.['quoted'] ?? text.trim();
  const marked = /^`(?<marked>[\s\S]*)`$/u.exec(inner)?.groups?.['marked'];
  // Bold and italic letters of a Markdown text are read, and not drawn
  const clean =
    marked === undefined
      ? inner
      : marked.replaceAll(/(?<mark>\*{1,2}|_{1,2})(?<body>\S(?:.*?\S)?)\k<mark>/gu, '$<body>');
  return clean
    .replaceAll(/<br\s*\/?>|\\n/giu, '\n')
    .replaceAll(/<\/?(?:b|i|u|em|strong|code|span|small|sub|sup)(?:\s[^>]*)?>/giu, '')
    .replaceAll(
      /[&#](?:#?(?<code>\d+)|(?<name>[a-z]+));/giu,
      (whole, code?: string, name?: string) => {
        if (code !== undefined) return charOf(Number(code)) ?? whole;
        return ENTITIES[name ?? ''] ?? ENTITIES[name?.toLowerCase() ?? ''] ?? whole;
      },
    )
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

export const colorIn = (value = ''): Color | undefined =>
  value === 'none' ? NO_COLOR : colorOf(value);

/** `fill:#f9f,stroke:#333,stroke-width:4px` */
export function lookIn(text: string): SketchLook {
  const values = new Map(
    text
      // Neither the commas of `rgb(…)`, nor those with a stroke before them
      .split(/(?<!\\),(?![^(]*\))|;/u)
      .map((part): [string, string] => {
        const at = part.indexOf(':');
        return [part.slice(0, Math.max(0, at)).trim(), part.slice(at + 1).trim()];
      }),
  );
  const color = (name: string) => colorIn(values.get(name));
  const width = Number.parseFloat(values.get('stroke-width') ?? '');
  const dash = (values.get('stroke-dasharray') ?? '').split(/[\s,\\]+/u).map(Number);
  const look = {
    fill: color('fill'),
    stroke: color('stroke'),
    color: color('color'),
    strokeWidth: width >= 0 ? width : undefined,
    dash: dash.length > 1 && dash.every((long) => long > 0) ? dash : undefined,
  };
  return Object.fromEntries(Object.entries(look).filter(([, value]) => value !== undefined));
}

const list = (names: string): string[] =>
  names.split(',').flatMap((name) => (name.trim() === '' ? [] : [name.trim()]));

/** Names given to looks (`classDef`), and who wears them: both can stand anywhere in the text. */
export function classes() {
  const looks = new Map<string, SketchLook>();
  const wearers: [id: string, name: string][] = [];
  const own: [id: string, look: SketchLook][] = [];
  return {
    wear(ids: string, names: string): void {
      list(ids).forEach((id) => {
        list(names).forEach((name) => {
          wearers.push([id, name]);
        });
      });
    },
    /** Reads a line about looks. `false` when it is about something else. */
    read(line: string): boolean {
      const [, word, names = '', rest = ''] =
        /^(classDef|cssClass|class|style)\s+("[^"]*"|[^\s,]+(?:\s*,\s*[^\s,]+)*)\s+(.+?);?$/u.exec(
          line,
        ) ?? [];
      if (word === undefined) return false;
      const ids = names.replaceAll('"', '');
      if (word === 'classDef')
        list(ids).forEach((name) => {
          looks.set(name, lookIn(rest));
        });
      else if (word === 'style')
        list(ids).forEach((id) => {
          own.push([id, lookIn(rest)]);
        });
      else this.wear(ids, rest);
      return true;
    },
    /** The look of each one that has any. */
    looksOf(ids: Iterable<string>): Map<string, SketchLook> {
      const standard = looks.get('default') ?? {};
      const found = new Map([...ids].map((id) => [id, standard]));
      wearers.forEach(([id, name]) => {
        if (found.has(id)) found.set(id, { ...found.get(id), ...looks.get(name) });
      });
      own.forEach(([id, look]) => {
        if (found.has(id)) found.set(id, { ...found.get(id), ...look });
      });
      return found;
    },
  };
}
export type Classes = ReturnType<typeof classes>;
