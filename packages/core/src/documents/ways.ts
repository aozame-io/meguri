/** Which document belongs to which drawing: the head of the document has the way to the file of the drawing. */
import type { Language } from '../templates/template';
import { headIn } from './marks';
import { DOCUMENT_KINDS, type DocumentKind } from './words';

/** A Mac may give the letters of a name in parts. */
const namesIn = (way: string): string[] => way.normalize('NFC').split('/');
/** The way from one file to another. Both begin at the same folder: `docs/design.md` and `shop.megu` give `../shop.megu`. */
export function wayBetween(from: string, to: string): string {
  const [here, there] = [namesIn(from).slice(0, -1), namesIn(to)];
  const same = here.findIndex((name, i) => name !== there[i] || i === there.length - 1);
  const shared = same === -1 ? here.length : same;
  return [...here.slice(shared).map(() => '..'), ...there.slice(shared)].join('/');
}

export type DocumentHead = {
  readonly kind: DocumentKind | undefined;
  readonly language: Language | undefined;
  /** The way from the document to the drawing, where it was known. */
  readonly drawing: string | undefined;
  /** The ids of the parts that were made. */
  readonly parts: readonly string[];
};
const LANGUAGES = ['en', 'ja', 'zh'] as const satisfies readonly Language[];
/** What a document that was made of a drawing says of itself: nothing for any other text. The beginning of the file is enough. */
export function documentHead(text: string): DocumentHead | undefined {
  const head = headIn(text);
  if (head === undefined) return undefined;
  return {
    kind: DOCUMENT_KINDS.find((one) => one === head.kind),
    language: LANGUAGES.find((one) => one === head.language),
    drawing: head.from,
    parts: head.known,
  };
}
