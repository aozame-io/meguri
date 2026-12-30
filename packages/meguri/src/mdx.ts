/** Reads a text of MDX: Markdown, with the code in it as tokens that are shown as they are written. */
import { Marked, Tokenizer, type Token } from 'marked';

import { blockEnd, blockStart, codeEnd } from './mdxTokens';

/** Code of MDX. What it would show is not known: that would mean to run it. */
export type MdxToken = { type: 'mdx'; raw: string; text: string };

const tokenOf = (source: string, end: number | undefined): MdxToken | undefined => {
  if (end === undefined) return undefined;
  const raw = source.slice(0, end);
  return { type: 'mdx', raw, text: raw.trimEnd() };
};

/** A closing tag at the edge of a list, a quote or a table ends it. For Markdown it would be one more line of it. */
function untilTag(source: string): string {
  const width = /^ */u.exec(source)?.[0].length ?? 0;
  const end = source.search(new RegExp(`\\n {0,${String(width)}}</`, 'u'));
  return end === -1 ? source : source.slice(0, end + 1);
}
/** Fences can stand as far in as the tags around them: MDX has no code that is only indented. */
const FENCE =
  /^(?<indent>[ \t]{2,})(?<fence>`{3,}|~{3,})(?<lang>[^\n`]*)\n(?<text>(?:.*\n)*?)[ \t]*\k<fence>[^\S\n]*(?:\n|$)/u;

const mdx = new Marked({
  extensions: [
    {
      name: 'mdx',
      level: 'block',
      start: blockStart,
      tokenizer: (src) => tokenOf(src, blockEnd(src)),
    },
    {
      name: 'fence',
      level: 'block',
      tokenizer(src) {
        const { 0: raw, groups } = FENCE.exec(src) ?? {};
        if (raw === undefined) return undefined;
        const { indent = '', lang = '', text = '' } = groups ?? {};
        const lines = text.replace(/\n$/u, '').split('\n');
        const own = lines.map((line) =>
          line.startsWith(indent) ? line.slice(indent.length) : line,
        );
        return { type: 'code', raw, lang: lang.trim(), text: own.join('\n') };
      },
    },
    {
      name: 'mdxInline',
      level: 'inline',
      start(src) {
        const at = src.search(/[<{]/u);
        return at === -1 ? undefined : at;
      },
      tokenizer: (src) => tokenOf(src, codeEnd(src)),
    },
  ],
  tokenizer: {
    // There is neither HTML nor code by its indent
    code: () => undefined,
    html: () => undefined,
    tag: () => undefined,
    list(src) {
      return Tokenizer.prototype.list.call(this, untilTag(src));
    },
    blockquote(src) {
      return Tokenizer.prototype.blockquote.call(this, untilTag(src));
    },
    table(src) {
      return Tokenizer.prototype.table.call(this, untilTag(src));
    },
  },
});
export const readMdx = (text: string): readonly Token[] => mdx.lexer(text);
