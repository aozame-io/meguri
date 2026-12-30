/** Files of Markdown: each diagram of Mermaid in one is a page, and all else stays as it was written. */
import type { PageId } from '../brands';
import type { MarkdownBlock, UnreadBlock } from '../markdown';
import { newPage, type Diagram, type Page } from '../model';
import { isMermaid } from '../written/written';
import { DiagramError } from './error';
import { blockText, readMermaid } from './mermaid';

type Line = { readonly text: string; readonly start: number; readonly end: number };
/** The lines, each with its end. */
const linesIn = (text: string): Line[] =>
  [...text.matchAll(/[^\n]*\n|[^\n]+$/gu)].map(({ 0: line, index }) => ({
    text: line,
    start: index,
    end: index + line.length,
  }));

type Fenced = {
  readonly start: number;
  readonly end: number;
  readonly open: string;
  readonly inner: string;
  readonly close: string;
  readonly indent: string;
  /** What stands above it: the last heading. */
  readonly heading: string | undefined;
};
/** The code blocks of Mermaid. Those that are shown in another code block are none. */
function fencedIn(text: string): Fenced[] {
  const found: Fenced[] = [];
  let heading: string | undefined;
  let open: { line: Line; indent: string; fence: string; isOurs: boolean } | undefined;
  linesIn(text).forEach((line) => {
    if (open === undefined) {
      heading =
        /^\uFEFF? {0,3}#{1,6}[ \t]+(?<said>.*?)[ \t#]*\r?\n?$/u.exec(line.text)?.groups?.['said'] ??
        heading;
      const {
        indent = '',
        fence,
        info = '',
      } = /^\uFEFF?(?<indent>[ \t]*)(?<fence>`{3,}|~{3,})(?<info>[^\n]*)/u.exec(line.text)
        ?.groups ?? {};
      if (fence === undefined || (fence.startsWith('`') && info.includes('`'))) return;
      open = { line, indent, fence, isOurs: /^\s*mermaid(?:\s|$)/iu.test(info) };
      return;
    }
    const closed = /^[ \t]*(?<fence>`{3,}|~{3,})[ \t]*\r?\n?$/u.exec(line.text)?.groups?.['fence'];
    if (closed?.startsWith(open.fence) !== true) return;
    const { line: first, indent, isOurs } = open;
    open = undefined;
    if (!isOurs) return;
    const all = text.slice(first.end, line.start);
    const inner = all.replace(/\r?\n$/u, '');
    const close = `${all.slice(inner.length)}${line.text.trimEnd()}`;
    const end = line.start + line.text.trimEnd().length;
    found.push({ start: first.start, end, open: first.text, inner, close, indent, heading });
  });
  return found;
}
export const isMarkdown = (text: string): boolean => fencedIn(text).length > 0;

const shifted = (text: string, change: (line: string) => string): string =>
  text.split('\n').map(change).join('\n');

const dedented = (text: string, indent: string): string =>
  shifted(text, (line) => (line.startsWith(indent) ? line.slice(indent.length) : line.trimStart()));

/** A page, or why there is none. The diagram stays in the text then, as any other words. */
function pageOf(text: string, name: string): Page | DiagramError {
  const unknown = new DiagramError('none of the diagrams of Mermaid that are known here');
  if (!isMermaid(text)) return unknown;
  try {
    return readMermaid(text, name).pages[0] ?? unknown;
  } catch (error) {
    if (error instanceof DiagramError) return error;
    throw error;
  }
}
export function readMarkdown(source: string, isMdx = false): Diagram {
  const blocks: MarkdownBlock[] = [];
  const parts: string[] = [];
  const unread: UnreadBlock[] = [];
  const names = new Map<string, number>();
  let at = 0;
  fencedIn(source).forEach(({ start, end, open, inner, close, indent, heading }) => {
    const text = dedented(inner, indent);
    const said = heading?.replaceAll(/[*`]/gu, '').trim() ?? '';
    const base = said === '' ? 'Page' : said;
    const count = (names.get(base) ?? 0) + 1;
    const page = pageOf(text, count === 1 && base !== 'Page' ? base : `${base}-${String(count)}`);
    if (page instanceof DiagramError) {
      const { line } = page;
      const first = linesIn(source.slice(0, start)).length + 1;
      if (text.trim() !== '')
        unread.push({ text: text.trim(), line, lineInFile: first + (line ?? 0) });
      return;
    }
    names.set(base, count);
    parts.push(source.slice(at, start));
    blocks.push({ page, open, inner, close, indent });
    at = end;
  });
  parts.push(source.slice(at));
  const pages = blocks.map(({ page }) => page);
  return {
    pages: pages.length === 0 ? [newPage('Page-1')] : pages,
    kept: undefined,
    format: 'md',
    markdown: {
      parts,
      blocks,
      unread: unread.length === 0 ? undefined : unread,
      ...(isMdx && { isMdx }),
    },
  };
}

const named = (page: Page, id: PageId, name: string): Page => ({ ...page, id, name });
const LINE_ENDS = /\r\n?/gu;
/** What was typed in a field, which knows only one end of a line, with the ends of the lines as they were in the file. */
function withLineEnds(source: string, typed: string): string {
  const now = typed.replaceAll(LINE_ENDS, '\n');
  if (!source.includes('\r')) return now;
  const [old, next] = [source.split(/(?<=\n)/u), now.split(/(?<=\n)/u)];
  const isKept = (line: string | undefined, own: string | undefined): boolean =>
    line !== undefined && line.replaceAll(LINE_ENDS, '\n') === own;
  const changed = next.findIndex((line, i) => !isKept(old[i], line));
  const before = changed === -1 ? next.length : changed;
  const room = Math.min(old.length, next.length) - before;
  const ends = Array.from({ length: room }, (_, i) => isKept(old.at(-1 - i), next.at(-1 - i)));
  const after = ends.includes(false) ? ends.indexOf(false) : room;
  const beside = [old[before], old[before - 1]].find((line) => line?.endsWith('\n') === true) ?? '';
  const middle = next.slice(before, next.length - after).join('');
  return [
    ...old.slice(0, before),
    beside.endsWith('\r\n') ? middle.replaceAll('\n', '\r\n') : middle,
    ...old.slice(old.length - after),
  ].join('');
}

/**
 * The drawing after somebody wrote in the text of its file. A page whose diagram says the same stays as it is, with its places, and
 * one that says something else now is still the same page.
 */
export function rewrittenMarkdown(diagram: Diagram, typed: string): Diagram {
  const was = writeMarkdown(diagram);
  const source = withLineEnds(was, typed);
  if (was === source) return diagram;
  const next = readMarkdown(source);
  const { parts = [], blocks = [], unread } = next.markdown ?? {};
  const left = new Map(diagram.pages.map((page) => [page, blockText(page)]));
  const same = blocks.map(({ inner, indent }) => {
    const text = dedented(inner, indent);
    const found = [...left].find(([, own]) => own === text)?.[0];
    if (found !== undefined) left.delete(found);
    return found;
  });
  const others = [...left.keys()];
  const known = blocks.map(({ page: read, open, inner, close, indent }, i): MarkdownBlock => {
    const own = same[i];
    const id = own === undefined ? (others.shift()?.id ?? read.id) : own.id;
    const page = named(own ?? read, id, read.name);
    return { page, open, inner, close, indent };
  });
  const pages = known.map(({ page }) => page);
  return {
    ...diagram,
    pages: pages.length === 0 ? next.pages : pages,
    markdown: { ...diagram.markdown, parts, blocks: known, unread },
  };
}
/** The pages by what stands in their code blocks. */
export const pagesInMarkdown = ({ pages }: Diagram): Map<string, Page> =>
  new Map(
    pages.flatMap((page) => {
      const text = blockText(page);
      return text === undefined ? [] : [[text.trim(), page] as const];
    }),
  );

/** The file with what was changed on its pages. A page that is new comes at the end, and one that is gone takes its diagram with it. */
export function writeMarkdown({ pages, markdown }: Diagram): string {
  const { parts = [''], blocks = [] } = markdown ?? {};
  const own = new Map(pages.map((page) => [page.id, page]));
  const written = blocks.map(({ page, open, inner, close, indent }) => {
    const now = own.get(page.id);
    own.delete(page.id);
    if (now?.things === page.things) return `${open}${inner}${close}`;
    const text = now && blockText(now);
    if (text === undefined) return '';
    if (text === dedented(inner, indent)) return `${open}${inner}${close}`;
    const said = shifted(text, (line) => (line.trim() === '' ? line : `${indent}${line}`));
    return `${open}${said}${close}`;
  });
  const body = parts.map((part, i) => `${part}${written[i] ?? ''}`).join('');
  const newline = body.includes('\r\n') ? '\r\n' : '\n';
  const added = [...own.values()].flatMap((page) => {
    const text = blockText(page);
    return text === undefined ? [] : [['```mermaid', text, '```', ''].join(newline)];
  });
  if (added.length === 0) return body;
  return [...(body.trim() === '' ? [] : [`${body.trimEnd()}${newline}`]), ...added].join(newline);
}
