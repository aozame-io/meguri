/** The part of YAML that pictures of data are made of: names with values, lists and what is indented under them. */
import { DiagramError } from '../file/error';

type Line = { readonly depth: number; readonly text: string; readonly number: number };
const NAMED = /^(?<name>"[^"]*"|'[^']*'|[^\s"'#[{][^#]*?) ?:(?: +(?<value>.*))?$/u;

const unquoted = (text: string): string => /^(["'])(.*)\1$/u.exec(text)?.[2] ?? text;
/** `[80, 443]` and `{ a: 1 }`, where words need no quotes. Nothing when it is not closed. */
function flowValue(text: string): unknown {
  const words = [
    ...text.matchAll(
      /"(?:[^"\\]|\\.)*"|'[^']*'|[[\]{},]|(?<=["']):|:(?= |$)|(?:[^[\]{},:\s]|:(?! |$))(?:[^[\]{},:\s]|:(?! |$)|\s(?=\S))*/gu,
    ),
  ]
    .map(([word]) => word.trim())
    .filter((word) => word !== '');
  let next = 0;
  const value = (): unknown => {
    const word = words[next];
    // Nothing is said, as in `{ a: }`
    if (word === undefined || /^[\]},]$/u.test(word)) return null;
    next += 1;
    if (word !== '[' && word !== '{') return plainValue(word);
    const [close, all] = [word === '[' ? ']' : '}', [] as [string, unknown][]];
    // oxlint-disable-next-line no-restricted-syntax -- goes on until the sign that closes it
    while (next < words.length && words[next] !== close) {
      const start = next;
      const first = value();
      const isNamed = words[next] === ':';
      if (isNamed) next += 1;
      all.push([String(first), isNamed ? value() : word === '[' ? first : null]);
      if (words[next] === ',') next += 1;
      if (next === start) return undefined;
    }
    next += 1;
    return word === '[' ? all.map(([, one]) => one) : Object.fromEntries(all);
  };
  const found = value();
  return next === words.length ? found : undefined;
}
/** A value in one line. */
function plainValue(text: string): unknown {
  if (/^["']/u.test(text)) return unquoted(text);
  if (/^[[{]/u.test(text)) {
    try {
      return JSON.parse(text);
    } catch {
      // Without quotes it is no JSON
      return flowValue(text) ?? text;
    }
  }
  if (/^(?:true|false)$/iu.test(text)) return text.toLowerCase() === 'true';
  if (text === '' || text === '~' || text === 'null') return null;
  return /^-?\d+(?:\.\d+)?$/u.test(text) ? Number(text) : text;
}
const wrongAt = ({ number, text }: Line): DiagramError =>
  new DiagramError(`line ${String(number)} cannot be read: ${text.slice(0, 80)}`, { line: number });

/** The lines from a place on that are deeper than one, and the place after them. */
function under(lines: readonly Line[], from: number, depth: number): readonly Line[] {
  const end = lines.findIndex((line, i) => i >= from && line.depth <= depth);
  return lines.slice(from, end === -1 ? undefined : end);
}
function blockOf(lines: readonly Line[]): unknown {
  const [first] = lines;
  if (first === undefined) return null;
  const heads = lines.flatMap((line, i) => (line.depth === first.depth ? [{ line, i }] : []));
  const early = lines.find((line) => line.depth < first.depth);
  if (early !== undefined) throw wrongAt(early);
  if (/^-(?: |$)/u.test(first.text)) {
    return heads.map(({ line, i }) => {
      if (!/^-(?: |$)/u.test(line.text)) throw wrongAt(line);
      const rest = line.text.slice(1).trimStart();
      const inner = under(lines, i + 1, line.depth);
      if (rest === '') return blockOf(inner);
      if (!NAMED.test(rest) || /^["'].*["']$/u.test(rest)) return plainValue(rest);
      // The first name of an object stands beside the sign of the list
      const depth = line.depth + line.text.length - rest.length;
      return blockOf([{ ...line, depth, text: rest }, ...inner]);
    });
  }
  if (lines.length === 1 && !NAMED.test(first.text)) return plainValue(first.text);
  return Object.fromEntries(
    heads.flatMap(({ line, i }): [string, unknown][] => {
      // A list may stand as far left as the name it is of
      if (/^-(?: |$)/u.test(line.text)) return [];
      const { name, value = '' } = NAMED.exec(line.text)?.groups ?? {};
      if (name === undefined) throw wrongAt(line);
      if (/^[|>][+-]?\d*[+-]?$/u.test(value)) {
        const own = under(lines, i + 1, line.depth);
        const least = Math.min(...own.map(({ depth }) => depth));
        const said = own.map(
          ({ depth, text }) => `${' '.repeat(Math.max(0, depth - least))}${text}`,
        );
        return [[unquoted(name), said.join(value.startsWith('|') ? '\n' : ' ')]];
      }
      // `&base` only names the value for others
      const plainer = value.replace(/^&\S+(?: +|$)/u, '');
      if (plainer !== '') return [[unquoted(name), plainValue(plainer)]];
      const next = lines[i + 1];
      const isList = next?.depth === line.depth && /^-(?: |$)/u.test(next.text);
      const end = heads.find((head) => head.i > i && !/^-(?: |$)/u.test(head.line.text))?.i;
      const inner = isList ? lines.slice(i + 1, end) : under(lines, i + 1, line.depth);
      return [[unquoted(name), blockOf(inner)]];
    }),
  );
}

export const yamlValue = (text: string): unknown =>
  blockOf(
    text.split('\n').flatMap((whole, i): Line[] => {
      const line = whole.replace(/(?:^|\s)#.*$/u, '').trimEnd();
      const own = line.trimStart();
      return own === '' || own === '---'
        ? []
        : [{ depth: line.length - own.length, text: own, number: i + 2 }];
    }),
  );
