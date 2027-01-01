/** Writes into a file what something comes from. All else in it stays as it is, to the letter. */
import { itemsIn, numbersIn, sourceLines, type Item } from './items';

const BETWEEN = /([\s,、，;；/／・]+)/u;
/** What a cell or a line says it comes from, with a number more or less. */
export function withSource(said: string, id: string, isLinked: boolean): string {
  const isIt = (part: string): boolean => {
    const [one, ...more] = numbersIn(part);
    return one === id && more.length === 0;
  };
  if (isLinked) {
    if (numbersIn(said).includes(id)) return said;
    const end = said.trimEnd();
    if (end === '') return id;
    const between = /[、\n]/u.exec(end)?.[0] ?? ', ';
    return `${end}${between}${id}${said.slice(end.length)}`;
  }
  // Every second one is what stands between two
  const parts = said.split(BETWEEN);
  const left = parts.flatMap((part, i) =>
    i % 2 === 0 && part !== '' && !isIt(part) ? [{ part, before: parts[i - 1] ?? '' }] : [],
  );
  return left.map(({ part, before }, i) => (i === 0 ? part : before + part)).join('');
}

const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  new Set(a).size === new Set(b).size && a.every((id) => b.includes(id));
/** Whether a file says that after the change: then it was understood as it was meant. */
export const saysSources = (now: Item | undefined, sources: readonly string[]): boolean =>
  now !== undefined && sameSet(now.from, sources);

/** A design in a text, which says it in a line below its heading. Nothing when it cannot be written there. */
export function linkedWords(
  text: string,
  { id: own, line }: Item,
  id: string,
  isLinked: boolean,
): string | undefined {
  // Every second one is the end of a line
  const pieces = text.split(/(\r\n|\r|\n)/u);
  const end = pieces[1] ?? '\n';
  const places = sourceLines(text, line);
  const before = itemsIn({ path: 'a.md', text }).find((item) => item.line === line);
  if (before?.id !== own) return undefined;
  const [first] = places;
  const at = (line - 1) * 2;
  if (first === undefined) {
    if (!isLinked) return text;
    const isBlankBelow = (pieces[at + 2] ?? '').trim() === '';
    pieces[at] += `${end}${end}元: ${id}${isBlankBelow ? '' : end}`;
  } else
    (isLinked ? [first] : places).forEach((place) => {
      const said = pieces[(place - 1) * 2] ?? '';
      const colon = said.search(/[:：]/u) + 1;
      const head = /^[:：]\**\s*/u.exec(said.slice(colon - 1))?.[0] ?? '';
      const rest = said.slice(colon - 1 + head.length);
      const gap = isLinked && !/\s$/u.test(head) ? ' ' : '';
      const next = withSource(rest, id, isLinked);
      pieces[(place - 1) * 2] = said.slice(0, colon - 1) + head + (rest === '' ? gap : '') + next;
    });
  const after = pieces.join('');
  const now = itemsIn({ path: 'a.md', text: after }).find((item) => item.line === line);
  const wanted = [...before.from.filter((one) => one !== id), ...(isLinked ? [id] : [])];
  return saysSources(now, wanted) ? after : undefined;
}
