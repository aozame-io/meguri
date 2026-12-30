/** The four ways to write the rules of a grammar: calls (`railroad`), EBNF, ABNF and PEG. All say the same tree. */
import type { Range } from './kind';
import { manyOf, tokensOf, type Token, type Tokens } from './scan';

export type Leaf = {
  readonly kind: 'leaf';
  readonly form: 'terminal' | 'name' | 'special';
  readonly label: string;
  readonly at: Range;
  /** How it is written, by the fields that `write` knows. Left out, it changes only in the text. */
  readonly field?: Field | undefined;
};
export type Field = 'text' | 'raw' | 'name' | 'dashed' | 'sign';
export type Track =
  | Leaf
  | { readonly kind: 'row'; readonly items: readonly Track[] }
  | { readonly kind: 'choice'; readonly items: readonly Track[] }
  | { readonly kind: 'maybe'; readonly item: Track }
  /** Once or more often, or also not at all. */
  | {
      readonly kind: 'many';
      readonly item: Track;
      readonly isAny: boolean;
      readonly label: string;
    };
type Rule = { readonly name: Token; readonly track: Track };

const COMMON = {
  skipSpace: /\s+/u,
  skipComment: /%%[^\n]*/u,
  skipAbout: /accTitle[^\S\n]*:[^\n]*|accDescr\s*(?::[^\n]*|\{[^}]*\})/u,
  title: /title[^\S\n][^\n]*/u,
};
const TEXT = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/su;
const NAME = /[A-Za-z_][\w-]*/u;

const several = (kind: 'row' | 'choice', items: readonly Track[]): Track => {
  const [first] = items;
  return items.length === 1 && first !== undefined ? first : { kind, items };
};
const plainText = (said: string): string =>
  said
    .slice(1, -1)
    .replaceAll(/\\(?<sign>[\s\S])/gu, (_, sign: string) =>
      sign === 'n' ? '\n' : sign === 't' ? '\t' : sign === 'r' ? '' : sign,
    );
const leaf = (
  form: Leaf['form'],
  { said, at }: Token,
  field: Field | undefined,
  label = said,
): Leaf => ({ kind: 'leaf', form, label, at, field });
const textLeaf = (token: Token, form: Leaf['form'] = 'terminal'): Leaf =>
  leaf(form, token, 'text', plainText(token.said));
const manyTimes = (item: Track, isAny: boolean, label = ''): Track => ({
  kind: 'many',
  item,
  isAny,
  label,
});
/** One with signs behind it. */
const signed = (item: Track, sign: string): Track =>
  sign === '?' ? { kind: 'maybe', item } : manyTimes(item, sign === '*');

type Way = {
  readonly rules: Readonly<Record<string, RegExp>>;
  /** What stands between the name of a rule and what it says. */
  readonly is: string;
  readonly track: (tokens: Tokens) => Track;
};
/** `a | b c`: ways to go on, each with parts one after the other. */
function choiceIn(tokens: Tokens, one: () => Track | undefined): Track {
  const row = (): Track => {
    const items = manyOf(one);
    if (items.length === 0) throw tokens.wrong();
    return several('row', items);
  };
  const first = row();
  return several('choice', [
    first,
    ...manyOf(() => (tokens.take('or') === undefined ? undefined : row())),
  ]);
}

const CALLS: Way = {
  rules: {
    ...COMMON,
    skipBlock: /\/\*[\s\S]*?\*\//u,
    call: /(?:sequence|choice|optional|zeroOrMore|oneOrMore|terminal|nonterminal|special)(?![\w-])/u,
    text: TEXT,
    name: NAME,
    sign: /[=;(),]/u,
  },
  is: '=',
  track(tokens) {
    const sign = (said: string): void => {
      if (tokens.need('sign').said !== said) throw tokens.wrong();
    };
    const one = (): Track => {
      const { said: word } = tokens.need('call');
      sign('(');
      const track = ((): Track => {
        if (word === 'terminal') return textLeaf(tokens.need('text'));
        if (word === 'nonterminal') return textLeaf(tokens.need('text'), 'name');
        if (word === 'special') return textLeaf(tokens.need('text'), 'special');
        const first = one();
        if (word === 'optional') return { kind: 'maybe', item: first };
        if (word === 'zeroOrMore' || word === 'oneOrMore')
          return manyTimes(first, word === 'zeroOrMore');
        const more = manyOf(() => {
          if (tokens.peek()?.said !== ',') return undefined;
          sign(',');
          return one();
        });
        return several(word === 'choice' ? 'choice' : 'row', [first, ...more]);
      })();
      sign(')');
      return track;
    };
    return one();
  },
};
const EBNF: Way = {
  rules: {
    ...COMMON,
    skipBlock: /\/\*[\s\S]*?\*\/|\(\*[\s\S]*?\*\)|,/u,
    special: /\?\s*[^?\s;][^?;]*\?/u,
    text: TEXT,
    name: NAME,
    or: /\|/u,
    sign: /::=|[=;]/u,
    open: /[([{]/u,
    close: /[)\]}]/u,
    after: /[?*+]/u,
    but: /-/u,
  },
  is: '=',
  track(tokens) {
    const primary = (): Track | undefined => {
      const text = tokens.take('text');
      if (text !== undefined) return textLeaf(text);
      const name = tokens.take('name');
      if (name !== undefined) return leaf('name', name, 'name');
      const special = tokens.take('special');
      if (special !== undefined)
        return leaf('special', special, 'dashed', special.said.slice(1, -1).trim());
      const open = tokens.take('open');
      if (open === undefined) return undefined;
      const inner = choiceIn(tokens, term);
      const close = { '(': ')', '[': ']', '{': '}' }[open.said];
      if (tokens.need('close').said !== close) throw tokens.wrong();
      if (open.said === '(') return inner;
      return open.said === '[' ? { kind: 'maybe', item: inner } : manyTimes(inner, true);
    };
    const term = (): Track | undefined => {
      const first = primary();
      if (first === undefined) return undefined;
      const steps = manyOf(() => {
        const after = tokens.take('after');
        if (after !== undefined) return (track: Track) => signed(track, after.said);
        const but = tokens.take('but');
        if (but === undefined) return undefined;
        const other = primary();
        if (other === undefined) throw tokens.wrong();
        return (track: Track): Track => ({
          kind: 'row',
          items: [track, leaf('special', but, undefined), other],
        });
      });
      return steps.reduce((track, step) => step(track), first);
    };
    return choiceIn(tokens, term);
  },
};
const ABNF: Way = {
  rules: {
    ...COMMON,
    // At the end of its line it ends the rule
    sign: /[=]|;(?=[^\S\n]*(?:\n|$))/u,
    skipBehind: /;[^\n]+/u,
    text: /"[^"]*"/u,
    value: /%[xdbXDB][\dA-Fa-f]+(?:[-.][\dA-Fa-f]+)*/u,
    times: /\d*\*\d*|\d+/u,
    name: /[A-Za-z][\dA-Za-z-]*/u,
    or: /\//u,
    open: /[([]/u,
    close: /[)\]]/u,
  },
  is: '=',
  track(tokens) {
    const primary = (): Track | undefined => {
      const text = tokens.take('text');
      if (text !== undefined) return leaf('terminal', text, 'raw', text.said.slice(1, -1));
      const value = tokens.take('value');
      if (value !== undefined) return leaf('terminal', value, 'sign');
      const name = tokens.take('name');
      if (name !== undefined) return leaf('name', name, 'name');
      const open = tokens.take('open');
      if (open === undefined) return undefined;
      const inner = choiceIn(tokens, element);
      if (tokens.need('close').said !== (open.said === '(' ? ')' : ']')) throw tokens.wrong();
      return open.said === '(' ? inner : { kind: 'maybe', item: inner };
    };
    const element = (): Track | undefined => {
      const times = tokens.take('times');
      const inner = primary();
      if (times === undefined) return inner;
      if (inner === undefined) throw tokens.wrong();
      const [least = '', most = least] = times.said.split('*');
      const isAny = Number(least) === 0;
      if (isAny && most === '1') return { kind: 'maybe', item: inner };
      const isOpen = most === '' && Number(least) < 2;
      const said = most === least ? least : `${least === '' ? '0' : least}–${most}`;
      return manyTimes(inner, isAny, isOpen ? '' : `${said}×`);
    };
    return choiceIn(tokens, element);
  },
};
const PEG: Way = {
  rules: {
    ...COMMON,
    skipHash: /#[^\n]*/u,
    text: TEXT,
    name: NAME,
    or: /\//u,
    sign: /<-|;/u,
    open: /\(/u,
    close: /\)/u,
    after: /[?*+]/u,
    before: /[&!]/u,
    any: /\./u,
  },
  is: '<-',
  track(tokens) {
    const primary = (): Track | undefined => {
      const text = tokens.take('text');
      if (text !== undefined) return textLeaf(text);
      const name = tokens.take('name');
      if (name !== undefined) return leaf('name', name, 'name');
      const any = tokens.take('any');
      if (any !== undefined) return leaf('special', any, undefined, 'any');
      if (tokens.take('open') === undefined) return undefined;
      const inner = choiceIn(tokens, part);
      tokens.need('close');
      return inner;
    };
    const part = (): Track | undefined => {
      const before = tokens.take('before');
      const inner = primary();
      if (inner === undefined) {
        if (before !== undefined) throw tokens.wrong();
        return undefined;
      }
      const after = tokens.take('after');
      const whole = after === undefined ? inner : signed(inner, after.said);
      if (before === undefined) return whole;
      const said = before.said === '&' ? 'if' : 'if not';
      return { kind: 'row', items: [leaf('special', before, undefined, said), whole] };
    };
    return choiceIn(tokens, part);
  },
};
const WAYS: Readonly<Record<string, Way>> = { ebnf: EBNF, abnf: ABNF, peg: PEG };

export const HEADER = /^railroad(?:-(?<way>ebnf|abnf|peg))?(?:-beta)?(?!\S)/u;
export type Grammar = {
  readonly head: Range;
  readonly title: Token | undefined;
  readonly rules: readonly Rule[];
};
export function grammarIn(text: string, way: string | undefined): Grammar {
  const { rules, is, track } = WAYS[way ?? ''] ?? CALLS;
  const tokens = tokensOf(text, HEADER, rules);
  const titles = manyOf(() => tokens.take('title'));
  const found = manyOf(() => {
    const name = tokens.take('name');
    if (name === undefined) return undefined;
    const sign = tokens.need('sign').said;
    if (sign !== is && !(is === '=' && sign === '::=')) throw tokens.wrong();
    const rule = { name, track: track(tokens) };
    if (tokens.need('sign').said !== ';') throw tokens.wrong();
    return rule;
  });
  if (tokens.peek() !== undefined) throw tokens.wrong();
  return { head: tokens.head, title: titles.at(-1), rules: found };
}
