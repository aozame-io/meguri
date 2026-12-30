/**
 * Goes through the XML of a sheet once, tag by tag. A tree of it (file/xml.ts) would need many times the room of the file,
 * and a sheet can have a million cells.
 */
import { tooLarge } from '../file/error';
import { decoded } from '../file/xml';

export type Tag = {
  /** Without the letters before a colon, which each program chooses for itself. */
  readonly name: string;
  readonly isEnd: boolean;
  /** `<c/>`: nothing is in it, and no end follows. */
  readonly isEmpty: boolean;
  readonly attr: (name: string) => string | undefined;
  /** The text right behind it, up to the next tag. */
  readonly text: () => string;
};
// An attribute ends somewhere near: else a file with one quotation mark too many would be gone through again and again
const TAG =
  /<(?<end>\/?)(?:[\w.-]{1,40}:)?(?<name>[A-Za-z]\w{0,40})(?<attrs>(?:\s{1,200}[\w:.-]{1,60}="[^"<]{0,4000}")*)\s{0,200}(?<empty>\/?)>/gu;

/** `_x000D_` stands for a sign that XML has no room for. */
const signed = (text: string): string =>
  text.includes('_x')
    ? text.replaceAll(/_x(?<code>[\dA-Fa-f]{4})_/gu, (_, code: string) =>
        String.fromCodePoint(Number.parseInt(code, 16)),
      )
    : text;

/** A million cells have a few million. More would keep the browser busy for long. */
const MOST_TAGS = 20_000_000;

export function scan(xml: string, see: (tag: Tag) => void): void {
  let count = 0;
  // oxlint-disable-next-line no-restricted-syntax -- runs for every tag of a large file
  for (const found of xml.matchAll(TAG)) {
    const [all, end = '', name = '', given = '', empty = ''] = found;
    count += 1;
    if (count > MOST_TAGS) throw tooLarge('there is too much in the workbook');
    const attrs = /[\n\r\t]/u.test(given) ? given.replaceAll(/\s/gu, ' ') : given;
    const from = found.index + all.length;
    see({
      name,
      isEnd: end !== '',
      isEmpty: empty !== '',
      attr(wanted) {
        const at = attrs.indexOf(` ${wanted}="`);
        if (at === -1) return undefined;
        const start = at + wanted.length + 3;
        return decoded(attrs.slice(start, attrs.indexOf('"', start)));
      },
      text() {
        const to = xml.indexOf('<', from);
        return signed(decoded(xml.slice(from, to === -1 ? undefined : to)));
      },
    });
  }
}

/** The texts that cells share, by their numbers. How a word of Japanese is read aloud stands beside it, and is none of it. */
export function sharedIn(xml: string): readonly string[] {
  const all: string[] = [];
  let isAside = false;
  let words: string[] = [];
  scan(xml, (tag) => {
    if (tag.name === 'rPh') isAside = !tag.isEnd && !tag.isEmpty;
    else if (tag.name === 'si') {
      if (tag.isEnd || tag.isEmpty) all.push(words.join(''));
      words = [];
    } else if (tag.name === 't' && !tag.isEnd && !tag.isEmpty && !isAside) words.push(tag.text());
  });
  return all;
}
