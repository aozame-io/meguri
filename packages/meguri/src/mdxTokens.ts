/** Finds the code in a text of MDX: `import` and `export`, tags of components, and `{…}`. It is only found, and never run. */

/** What is passed as one: a text in quotes, a comment, or some of what is neither a bracket nor the end of a line. */
const PIECES =
  /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|\$\{(?:[^`{}]|\{[^{}]*\}|`[^`]*`)*\}|\$(?!\{)|[^$\\`])*`|\/\*[\s\S]*?\*\/|(?<!:)\/\/[^\n]*|[^\n"'(){}/[\]`]+|[\s\S]/gu;
const DEEPER: Readonly<Record<string, number>> = {
  '(': 1,
  '[': 1,
  '{': 1,
  ')': -1,
  ']': -1,
  '}': -1,
};
/** The place after the first piece where `isEnd` holds. `depth` counts the brackets that are open after it. */
function endAt(
  source: string,
  isEnd: (piece: string, depth: number, after: number) => boolean,
): number | undefined {
  let depth = 0;
  // oxlint-disable-next-line no-restricted-syntax -- it stops at the first end: the rest of a long file is not read for each block
  for (const { 0: piece, index } of source.matchAll(PIECES)) {
    depth += DEEPER[piece] ?? 0;
    const after = index + piece.length;
    if (isEnd(piece, depth, after)) return after;
  }
  return undefined;
}

/** The end of a `{…}` that the text begins with. */
const expressionEnd = (source: string): number | undefined =>
  // Without the second one, a text with many open brackets would be read to its end for each of them
  source.startsWith('{') && source.includes('}')
    ? endAt(source, (_, depth) => depth === 0)
    : undefined;

const EMPTY_LINE = /[^\S\n]*(?:\n|$)/uy;
const isEmptyAt = (source: string, at: number): boolean => {
  EMPTY_LINE.lastIndex = at;
  return EMPTY_LINE.test(source);
};
/** The end of the lines with `import` and `export` that the text begins with: an empty line outside of all brackets. */
function moduleEnd(source: string): number | undefined {
  if (!/^(?:import|export)[ \t]/u.test(source)) return undefined;
  const isLast = (piece: string, after: number): boolean =>
    piece === '\n' && isEmptyAt(source, after);
  return (
    endAt(source, (piece, depth, after) => depth <= 0 && isLast(piece, after)) ??
    // A bracket is still open, as while somebody writes
    endAt(source, (piece, _, after) => isLast(piece, after)) ??
    source.length
  );
}

/** `<` and a name at once, or a fragment: `a < b` is no tag. */
const NAME = /^<\/?(?:[\p{L}$_][\p{L}\p{N}$._:-]*|(?=>))/u;
const BETWEEN = /(?:\s+|[\p{L}$_][\p{L}\p{N}$_:-]*|=|"[^"]*"|'[^']*'|\/(?=\s*>))*/uy;
/** The end of a tag, whose attributes can have `{…}` in them. */
function attributesEnd(source: string, from: number): number | undefined {
  BETWEEN.lastIndex = from;
  const at = from + (BETWEEN.exec(source)?.[0].length ?? 0);
  if (source[at] === '>') return at + 1;
  const end = expressionEnd(source.slice(at));
  return end === undefined ? undefined : attributesEnd(source, at + end);
}
/** The end of a tag or a `{…}` that the text begins with. */
export function codeEnd(source: string): number | undefined {
  const [name] = NAME.exec(source) ?? [];
  return name === undefined ? expressionEnd(source) : attributesEnd(source, name.length);
}

/** The end of the line when there is nothing but tags and `{…}` from there to it. */
function codeLineEnd(source: string, from: number): number | undefined {
  const end = codeEnd(source.slice(from));
  if (end === undefined) return undefined;
  const at = from + end;
  const next = at + (/^[^\S\n]*/u.exec(source.slice(at))?.[0].length ?? 0);
  if (next === source.length) return next;
  return source[next] === '\n' ? next + 1 : codeLineEnd(source, next);
}
const linesEnd = (source: string): number | undefined =>
  codeLineEnd(source, /^[^\S\n]*/u.exec(source)?.[0].length ?? 0);

/** The end of a block of code that the text begins with. */
export const blockEnd = (source: string): number | undefined =>
  moduleEnd(source) ?? linesEnd(source);

/** Where a paragraph makes way for a line of tags. */
export function blockStart(source: string): number | undefined {
  const [paragraph = ''] = /^(?:.*\S.*(?:\n|$))*/u.exec(source) ?? [];
  return [...paragraph.matchAll(/\n(?=[^\S\n]*[<{])/gu)]
    .map(({ index }) => index + 1)
    .find((at) => linesEnd(source.slice(at)) !== undefined);
}
