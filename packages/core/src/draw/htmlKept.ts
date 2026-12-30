/** What is known of HTML and its pictures before any is drawn. That is loaded with the first one (`htmlPicture.ts`). */
import { bytesOf } from '../bytes';
import type { Size } from '../canvas/view';
import { textInPng } from '../file/pngText';

export const NAME = 'meguri-html';
export const HEAD = 'data:image/png;base64,';
/** How wide a picture of HTML can be. */
export const MOST_HTML_WIDTH = 2000;
/** More than a picture of HTML is wide or high. */
const MOST_LENGTH = 10_000;

/** The names that HTML has. Another in the first place is a component of some framework, or XML. */
const NAMES =
  /^<(?:!doctype\s+html|html|head|body|style|a|abbr|address|article|aside|b|blockquote|button|caption|code|dd|details|dialog|div|dl|dt|em|fieldset|figure|footer|form|h[1-6]|header|hr|i|img|input|label|legend|li|main|mark|menu|meter|nav|ol|p|pre|progress|section|select|small|span|strong|summary|table|tbody|td|textarea|tfoot|th|thead|time|tr|u|ul)(?=[\s>/])/iu;
/** Whether a text is written in HTML from its beginning to its end. A name with a capital letter is a component in JSX. */
export function isHtml(text: string): boolean {
  const trimmed = text.replace(/^(?:\s|<!--(?!-?>)[\s\S]*?-->)+/u, '').trimEnd();
  const [name = ''] = NAMES.exec(trimmed) ?? [];
  return name !== '' && !/^<[A-Z][a-z]/u.test(trimmed) && trimmed.endsWith('>');
}

/** What a picture was made of. */
export type HtmlSource = {
  readonly html: string;
  /** As wide as it was asked to be. Left out, as wide as it needs. */
  readonly width: number | undefined;
  readonly size: Size;
};

/** The text stands behind the first 33 bytes of the file, which are 44 letters, so the picture need not be read. */
const [FROM, TO] = [HEAD.length + 44, HEAD.length + 44 + 32];
/** Whether a picture was made of HTML that it still has. */
export function isOfHtml(image: string | undefined): image is string {
  if (image?.startsWith(HEAD) !== true) return false;
  try {
    return atob(image.slice(FROM, TO)).slice(4).startsWith(`tEXt${NAME}\0`);
  } catch {
    return false;
  }
}
/** What the picture was made of. It comes from a file, so it is only a text until it is drawn as any other HTML. */
export async function htmlIn(image: string): Promise<HtmlSource | undefined> {
  if (!isOfHtml(image)) return undefined;
  try {
    const text = await textInPng(bytesOf(image.slice(HEAD.length)), NAME);
    const found: unknown = JSON.parse(decodeURIComponent(text ?? ''));
    if (typeof found !== 'object' || found === null) return undefined;
    const { html, width, size } = found as Partial<Record<keyof HtmlSource, unknown>>;
    const { width: w, height: h } = (size ?? {}) as Partial<Record<keyof Size, unknown>>;
    if (typeof html !== 'string' || !isLength(w) || !isLength(h)) return undefined;
    return { html, width: isLength(width) ? width : undefined, size: { width: w, height: h } };
  } catch {
    return undefined;
  }
}
const isLength = (value: unknown): value is number =>
  typeof value === 'number' && value >= 1 && value <= MOST_LENGTH;
