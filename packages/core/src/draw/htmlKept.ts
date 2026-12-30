/** What is known of HTML and its pictures before any is drawn. That is loaded with the first one (`htmlPicture.ts`). */
import { fallback, maxValue, minValue, number, object, optional, parse, pipe } from 'valibot';

import { bytesOf } from '../bytes';
import type { Size } from '../canvas/view';
import { textInPng } from '../file/pngText';
import { MOST, textUpTo } from '../outside';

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

const LengthOf = pipe(number(), minValue(1), maxValue(MOST_LENGTH));
const SourceOf = object({
  html: textUpTo(MOST.text),
  width: fallback(optional(LengthOf), undefined),
  size: object({ width: LengthOf, height: LengthOf }),
});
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
    const found = parse(SourceOf, JSON.parse(decodeURIComponent(text ?? '')));
    return { ...found, width: found.width };
  } catch {
    return undefined;
  }
}
