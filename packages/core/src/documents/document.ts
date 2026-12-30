/**
 * Documents that are made of a drawing, and made anew when it changes: a design, the decisions, the screens. The words of
 * people in them stay where they are. The drawing is what counts for the rest.
 */
import { safeParse } from 'valibot';

import type { Diagram } from '../model';
import { MOST, textUpTo } from '../outside';
import type { Language } from '../templates/template';
import { factsOf, type Facts, type Shown } from './facts';
import { askOf, blockOf, hasMarks, headIn, headOf, renewed, type Made } from './marks';
import { DOCUMENT_KINDS, PART_WORDS, type DocumentKind } from './words';

export { DOCUMENT_KINDS, type DocumentKind } from './words';

export type DocumentOptions = {
  /** Left out, a design. A document that is there already keeps its kind and its language. */
  readonly kind?: DocumentKind | undefined;
  readonly language?: Language | undefined;
  /** What the drawing is called, for the heading at the top. */
  readonly name: string;
  /** The name of the file, `design.md` or `design.mdx`. The pictures lie in a folder beside it that is called after it. */
  readonly file: string;
  /** The text of the document as it is now. Left out, or empty, a new one begins. */
  readonly before?: string | undefined;
};
export type DrawnDocument = {
  readonly text: string;
  /** The pictures that it shows, each with the way to its file from the document. */
  readonly pictures: readonly { readonly page: number; readonly file: string }[];
  /** The headings of parts that somebody changed by hand, so that they are not as in the drawing. */
  readonly kept: readonly string[];
  /** Those of which nothing is in the drawing any more. What was written about them is still there. */
  readonly gone: readonly string[];
};

const unique = (parts: readonly Made[]): Made[] =>
  [...new Map(parts.toReversed().map((part) => [part.id, part])).values()].toReversed();

/** The parts of a document, in their order. */
function partsOf({ pages, decided, decisions, open }: Facts, kind: DocumentKind): Made[] {
  if (kind === 'decisions') return unique([...decisions, ...open]);
  if (kind === 'screens') {
    const framed = pages.filter(({ hasFrames }) => hasFrames);
    const all = framed.length > 0 ? framed : pages;
    return unique(
      all.flatMap(({ picture: { id, text }, screens }) => {
        const own: Made[] = screens.length === 0 ? [] : [{ id, text }];
        own.push(...screens);
        return own;
      }),
    );
  }
  return unique([
    ...pages.flatMap(({ picture, tables, links, screens, hasFrames }) => {
      const [list] = screens;
      const own = hasFrames && list !== undefined ? [list] : links;
      // What is to be written about a page comes after all that is made of it
      const all = [picture, ...tables, ...own].map(({ id, text }): Made => ({ id, text }));
      const { id, text } = all.pop() ?? picture;
      all.push({ id, text, ask: picture.ask });
      return all;
    }),
    ...decided,
    ...open,
  ]);
}
const everything = ({ pages, decided, decisions, open }: Facts): Made[] => [
  ...pages.flatMap(({ picture, tables, links, screens }) => [
    picture,
    ...tables,
    ...links,
    ...screens,
  ]),
  ...decided,
  ...decisions,
  ...open,
];

/** The kinds that there is anything for in the drawing. */
export function documentKindsOf(diagram: Diagram): DocumentKind[] {
  const facts = factsOf(diagram, 'en', '.');
  return DOCUMENT_KINDS.filter((kind) => partsOf(facts, kind).length > 0);
}

const isKind = (kind: string): kind is DocumentKind => DOCUMENT_KINDS.some((one) => one === kind);
const isLanguage = (name: string): name is Language => Object.hasOwn(PART_WORDS, name);
/** Whether a text is such a document, or has marks to be filled. */
export const isDrawnDocument = (text: string): boolean =>
  headIn(text) !== undefined || hasMarks(text);
const DocumentText = textUpTo(MOST.text);
/** The text of a file that somebody chose; nothing for one that is too large. */
export async function documentTextIn(file: Blob): Promise<string | undefined> {
  // No letter takes more than four bytes
  if (file.size > MOST.text * 4) return undefined;
  const { success, output } = safeParse(DocumentText, await file.text());
  return success ? output : undefined;
}
/** The kind of a document that was made before. */
export function documentKindOf(text: string): DocumentKind | undefined {
  const kind = headIn(text)?.kind ?? '';
  return isKind(kind) ? kind : undefined;
}

/** All that can be put into a text by its mark: `page order`, with the first line of what it says. */
export const documentParts = (
  diagram: Diagram,
  language: Language = 'en',
): readonly { readonly id: string; readonly says: string }[] =>
  unique(everything(factsOf(diagram, language, '.'))).map(({ id, text }) => ({
    id,
    says: text.split('\n')[0] ?? '',
  }));

const headingOf =
  (made: ReadonlyMap<string, Made>, text: string) =>
  (id: string): string => {
    const own = made.get(id)?.text ?? text.slice(Math.max(0, text.indexOf(`meguri:${id} `)));
    return (/^#+ (?<title>.*)$/mu.exec(own)?.groups?.['title'] ?? id).trim();
  };

export function documentFrom(diagram: Diagram, options: DocumentOptions): DrawnDocument {
  const { name, file, before = '' } = options;
  const isMdx = /\.mdx$/iu.test(file);
  const isNew = before.trim() === '';
  const head = headIn(before);
  const language =
    head !== undefined && isLanguage(head.language) ? head.language : (options.language ?? 'en');
  const kind = head !== undefined && isKind(head.kind) ? head.kind : (options.kind ?? 'design');
  const words = PART_WORDS[language];
  const folder = `${(file.split('/').at(-1) ?? file).replace(/\.\w+$/u, '')}-pictures`;
  const facts = factsOf(diagram, language, folder);
  const parts = partsOf(facts, kind);
  const all = new Map(everything(facts).map((part) => [part.id, part]));
  const pictures = (text: string): DrawnDocument['pictures'] =>
    facts.shown
      .filter((one: Shown) => text.includes(`/${one.file})`))
      .map((one) => ({ page: one.page, file: `${folder}/${one.file}` }));
  if (isNew) {
    const text = [
      headOf({ kind, language, known: parts.map(({ id }) => id) }, isMdx),
      `# ${words.titles[kind](name)}`,
      ...(kind === 'design' ? [`## ${words.purpose}`, askOf(words.asks.purpose, isMdx)] : []),
      ...parts.flatMap((part) => [
        blockOf(part, isMdx),
        ...(part.ask === undefined ? [] : [askOf(part.ask, isMdx)]),
      ]),
    ].join('\n\n');
    return { text: `${text}\n`, pictures: pictures(text), kept: [], gone: [] };
  }
  const next = renewed(before, {
    all,
    parts:
      head === undefined
        ? undefined
        : parts.map(({ id, text, ask }) => ({
            id,
            text,
            ask: ask === undefined ? undefined : askOf(ask, isMdx),
          })),
    goneNote: words.gone,
    asks: new Set(Object.values(words.asks).map((ask) => askOf(ask, isMdx))),
    isMdx,
  });
  const titled = headingOf(all, next.text);
  return {
    text: next.text,
    pictures: pictures(next.text),
    kept: next.kept.map(titled),
    gone: next.gone.map(titled),
  };
}
