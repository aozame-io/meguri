/** Files of Markdown: each diagram of Mermaid in one is a page, and all else stays as it was written. */
import type { MarkdownBlock } from '../markdown';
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
        /^ {0,3}#{1,6}[ \t]+(?<said>.*?)[ \t#]*\r?\n?$/u.exec(line.text)?.groups?.['said'] ??
        heading;
      const {
        indent = '',
        fence,
        info = '',
      } = /^(?<indent>[ \t]*)(?<fence>`{3,}|~{3,})(?<info>[^\n]*)/u.exec(line.text)?.groups ?? {};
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

/** A page, or nothing for a diagram that cannot be read. It stays in the text then, as any other words. */
function pageOf(text: string, name: string): Page | undefined {
  if (!isMermaid(text)) return undefined;
  try {
    return readMermaid(text, name).pages[0];
  } catch (error) {
    if (error instanceof DiagramError) return undefined;
    throw error;
  }
}
export function readMarkdown(source: string): Diagram {
  const blocks: MarkdownBlock[] = [];
  const parts: string[] = [];
  const names = new Map<string, number>();
  let at = 0;
  fencedIn(source).forEach(({ start, end, open, inner, close, indent, heading }) => {
    const text = dedented(inner, indent);
    const said = heading?.replaceAll(/[*`]/gu, '').trim() ?? '';
    const base = said === '' ? 'Page' : said;
    const count = (names.get(base) ?? 0) + 1;
    const page = pageOf(text, count === 1 && base !== 'Page' ? base : `${base}-${String(count)}`);
    if (page === undefined) return;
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
    markdown: { parts, blocks },
  };
}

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
