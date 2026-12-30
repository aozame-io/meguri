/** Which letters of a code have which color. */
export const HUES = ['keyword', 'string', 'number', 'comment', 'tag', 'attr'] as const;
export type Hue = (typeof HUES)[number];
/** From one letter up to another. They stand in the order of the text, and none is in another. */
export type Colored = { readonly from: number; readonly to: number; readonly hue: Hue };

/** What highlight.js calls the parts of a code. Those without a color here look like the rest. */
const HUE_OF: Readonly<Record<string, Hue>> = {
  keyword: 'keyword',
  literal: 'keyword',
  meta: 'keyword',
  string: 'string',
  regexp: 'string',
  code: 'string',
  addition: 'string',
  number: 'number',
  symbol: 'number',
  bullet: 'number',
  comment: 'comment',
  quote: 'comment',
  name: 'tag',
  'selector-tag': 'tag',
  section: 'tag',
  deletion: 'tag',
  attr: 'attr',
  attribute: 'attr',
  property: 'attr',
  title: 'attr',
  type: 'attr',
  built_in: 'attr',
  link: 'attr',
  'selector-class': 'attr',
  'selector-id': 'attr',
};
const PART = /<span class="(?:hljs-)?(?<name>[\w-]+)[^"]*">|(?<end><\/span>)|(?<text>[^<]+)/gu;
const ENTITY = /&(?:amp|lt|gt|quot|#x27);/gu;

/** The colors in what highlight.js writes: only spans, and letters between them. */
export function colorsIn(html: string): readonly Colored[] {
  const found: Colored[] = [];
  const open: (Hue | undefined)[] = [];
  let at = 0;
  [...html.matchAll(PART)].forEach(({ groups = {} }) => {
    const { name, end, text } = groups;
    // Code within a string is code again. Any other part without a color has that of what it is in
    if (name !== undefined) open.push(name === 'subst' ? undefined : (HUE_OF[name] ?? open.at(-1)));
    else if (end !== undefined) open.pop();
    else if (text !== undefined) {
      const from = at;
      at += text.replaceAll(ENTITY, '.').length;
      const hue = open.at(-1);
      if (hue !== undefined) found.push({ from, to: at, hue });
    }
  });
  return found;
}

/** How many letters two texts share at the start, and then at the end. */
function sharedBy(a: string, b: string): readonly [number, number] {
  const most = Math.min(a.length, b.length);
  let start = 0;
  // oxlint-disable-next-line no-restricted-syntax -- it runs with each key, over all letters up to the change
  while (start < most && a[start] === b[start]) start += 1;
  let end = 0;
  // oxlint-disable-next-line no-restricted-syntax -- the same from the other side
  while (end < most - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  return [start, end];
}
/** The colors after a change, before the text is read again: they go along with their letters, and what is typed into a part has its color. */
export function movedAlong(
  colors: readonly Colored[],
  before: string,
  after: string,
): readonly Colored[] {
  const [start, end] = sharedBy(before, after);
  const gone = before.length - end;
  const by = after.length - before.length;
  const whereTo = (at: number, inside: number): number => {
    if (at <= start) return at;
    return at >= gone ? at + by : inside;
  };
  return colors
    .map(({ from, to, hue }) => ({
      from: whereTo(from, after.length - end),
      to: whereTo(to, start),
      hue,
    }))
    .filter(({ from, to }) => from < to);
}

const LANGUAGES: Readonly<Record<string, string>> = {
  bash: 'sh bash zsh env',
  c: 'c h',
  cpp: 'cc cpp cxx hpp',
  csharp: 'cs',
  css: 'css',
  diff: 'diff patch',
  dockerfile: 'dockerfile',
  go: 'go',
  ini: 'ini toml conf cfg properties editorconfig',
  java: 'java',
  javascript: 'js jsx mjs cjs',
  json: 'json jsonc json5 webmanifest',
  kotlin: 'kt kts',
  markdown: 'md mdx markdown',
  php: 'php',
  powershell: 'ps1',
  python: 'py',
  ruby: 'rb',
  rust: 'rs',
  scss: 'scss',
  sql: 'sql',
  swift: 'swift',
  typescript: 'ts tsx mts cts',
  xml: 'html htm xml xsl vue svelte plist',
  yaml: 'yaml yml',
};
const BY_END = new Map(
  Object.entries(LANGUAGES).flatMap(([language, ends]) =>
    ends.split(' ').map((end) => [end, language] as const),
  ),
);
/** Above it, reading the code again after each change is felt. */
export const MOST = 100_000;
/** A longer line is made by a program, with all of its colors in sight at once. */
const LONG_LINE = /.{2000}/u;
/** The language to color a file by. Nothing for a plain text, for a language that is not known, and where it would be slow. */
export function languageOf(name: string, text: string): string | undefined {
  if (text.length > MOST || LONG_LINE.test(text)) return undefined;
  return BY_END.get(name.split('.').at(-1)?.toLowerCase() ?? '');
}
