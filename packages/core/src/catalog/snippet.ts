/**
 * The code of a story, as a catalog gives it: what the component gets there, and the same code with other props. Read as
 * far as it is plain: a value that is worked out is known to be there, and not what it is.
 */
import { isPropValue, type Props, type PropValue } from './values';

type Attribute = {
  readonly name: string;
  readonly value: PropValue | undefined;
  readonly from: number;
  readonly to: number;
};
type Element = {
  /** From its `<` on to its end. */
  readonly code: string;
  readonly attributes: readonly Attribute[];
  /** Where another attribute goes. */
  readonly end: number;
  /** The words between its tags. `text` is left out when there is more than words. */
  readonly inside:
    | { readonly from: number; readonly to: number; readonly text?: string }
    | undefined;
};

/** What the words between the tags are called as a prop. */
const CHILDREN = 'children';
const PARTS = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|[{}]/gu;
/** The place after the `}` that belongs to the `{` there. */
function afterBraces(code: string, from: number): number {
  let depth = 0;
  const last = [...code.slice(from).matchAll(PARTS)].find(([part]) => {
    if (part === '{') depth += 1;
    if (part === '}') depth -= 1;
    return depth === 0;
  });
  return last === undefined ? code.length : from + last.index + last[0].length;
}

const plainText = (text: string): string =>
  text
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
/** The value of a piece of code, when that is a text, a number, `true` or `false`. */
export function valueOf(code: string): PropValue | undefined {
  const text = /^(?<quote>['"`])(?<inside>[^'"`\\$]*)\k<quote>$/u.exec(code.trim())?.groups;
  if (text !== undefined) return text['inside'];
  try {
    const value: unknown = JSON.parse(code);
    return isPropValue(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

const NAME = /\s*(?<name>[:@\w][\w:.-]*)(?:=(?<quoted>"[^"]*"|'[^']*'))?/uy;
/** The attributes from there on, and where they end. */
function attributesFrom(code: string, from: number): readonly [Attribute[], number] {
  const start = from + (/^\s*/u.exec(code.slice(from))?.[0].length ?? 0);
  // `{...rest}`
  if (code[start] === '{') return attributesFrom(code, afterBraces(code, start));
  NAME.lastIndex = start;
  const { name = '', quoted } = NAME.exec(code)?.groups ?? {};
  if (name === '') return [[], from];
  const after = NAME.lastIndex;
  const braced = quoted === undefined && code.startsWith('={', after);
  const to = braced ? afterBraces(code, after + 1) : after;
  // Vue writes code with a colon before the name: `:price="300"`
  const isCode = name.startsWith(':');
  const text = quoted === undefined ? undefined : plainText(quoted.slice(1, -1));
  const value = braced
    ? valueOf(code.slice(after + 2, to - 1))
    : text === undefined
      ? true
      : isCode
        ? valueOf(text)
        : text;
  const [others, end] = attributesFrom(code, to);
  return [[{ name: isCode ? name.slice(1) : name, value, from: start, to }, ...others], end];
}

/** The first element of that name. */
function elementOf(snippet: string, name: string): Element | undefined {
  const start = [...snippet.matchAll(/<(?<tag>[\w.-]+)/gu)].find(
    ({ groups }) => groups?.['tag'] === name,
  )?.index;
  if (start === undefined) return undefined;
  const code = snippet.slice(start);
  const [attributes, end] = attributesFrom(code, name.length + 1);
  const tag = /^\s*(?<alone>\/)?>/u.exec(code.slice(end));
  if (tag === null) return undefined;
  const from = end + tag[0].length;
  if (tag.groups?.['alone'] !== undefined)
    return { code: code.slice(0, from), attributes, end, inside: undefined };
  const close = `</${name}>`;
  const to = code.indexOf(close, from);
  if (to === -1) return undefined;
  const inside = code.slice(from, to);
  const text = /[<{]/u.test(inside)
    ? undefined
    : plainText(inside.trim().replaceAll(/\s*\n\s*/gu, ' '));
  return {
    code: code.slice(0, to + close.length),
    attributes,
    end,
    inside: { from, to, ...(text === undefined ? {} : { text }) },
  };
}

/** What the component gets in the story, as far as the code says it plainly. */
export function givenIn(snippet: string, name: string): Props {
  const element = elementOf(snippet, name);
  if (element === undefined) return {};
  const { attributes, inside } = element;
  const words = inside?.text === undefined || inside.text === '' ? {} : { [CHILDREN]: inside.text };
  return {
    ...Object.fromEntries(
      attributes.flatMap(({ name: prop, value }) => (value === undefined ? [] : [[prop, value]])),
    ),
    ...words,
  };
}

const isVue = (snippet: string): boolean => snippet.includes('<template');
const escaped = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
function attribute(name: string, value: PropValue, vue: boolean): string {
  if (value === true) return name;
  if (vue)
    return typeof value === 'string'
      ? `${name}="${escaped(value)}"`
      : `:${name}="${String(value)}"`;
  const isPlain = typeof value === 'string' && !/["\\&\n{]/u.test(value);
  return isPlain ? `${name}="${value}"` : `${name}={${JSON.stringify(value)}}`;
}
const words = (value: PropValue, vue: boolean): string => {
  const text = String(value);
  if (!/[<>{}&\n]/u.test(text) && text.trim() === text) return text;
  return vue ? escaped(text) : `{${JSON.stringify(text)}}`;
};

/** Without the indentation that all lines but the first have. */
function flush(code: string): string {
  const [first = '', ...rest] = code.split('\n');
  const depths = rest.filter((line) => line.trim() !== '').map((line) => line.search(/\S/u));
  const depth = depths.length === 0 ? 0 : Math.min(...depths);
  return [first, ...rest.map((line) => line.slice(depth))].join('\n');
}

/**
 * The element with these props in place of its own, to be put into the code of an app. `undefined` when the story has no
 * element of that name, as when it draws several things.
 */
export function codeWith(snippet: string, name: string, props: Props): string | undefined {
  const element = elementOf(snippet, name);
  if (element === undefined) return undefined;
  const { code, attributes, end, inside } = element;
  const vue = isVue(snippet);
  const has = new Set(attributes.map((one) => one.name));
  type Change = { readonly from: number; readonly to: number; readonly text: string };
  const changed = attributes.flatMap(({ name: prop, from, to }): Change[] => {
    const value = props[prop];
    if (value !== undefined) return [{ from, to, text: attribute(prop, value, vue) }];
    // What a story does only to watch the component, such as `onClick={fn()}`
    const isWatched = code.slice(from, to).endsWith('={fn()}');
    const before = /\s*$/u.exec(code.slice(0, from))?.[0].length ?? 0;
    return isWatched ? [{ from: from - before, to, text: '' }] : [];
  });
  const child = props[CHILDREN];
  const holds = child !== undefined && inside !== undefined && !has.has(CHILDREN);
  const added = Object.entries(props)
    .filter(([prop]) => !has.has(prop) && !(holds && prop === CHILDREN))
    .map(([prop, value]) => ` ${attribute(prop, value, vue)}`);
  const all: Change[] = [
    ...changed,
    ...(added.length === 0 ? [] : [{ from: end, to: end, text: added.join('') }]),
    ...(holds ? [{ from: inside.from, to: inside.to, text: words(child, vue) }] : []),
  ];
  return flush(
    all
      .toSorted((a, b) => b.from - a.from)
      .reduce((text, { from, to, text: now }) => text.slice(0, from) + now + text.slice(to), code),
  );
}
