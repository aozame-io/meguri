/**
 * The marks in a text of Markdown around what was made of a drawing. What stands between two of them is made anew when the
 * drawing changes; not one letter outside of them is ever touched, and what a person changed inside stays too.
 *
 *     <!-- meguri:page order 3f2a91bc -->
 *     ## Order …
 *     <!-- /meguri -->
 *
 * After the kind come the key of what it is about, and a number for the text as it was made: when that does not fit the text
 * any more, somebody wrote in it. Whoever writes a mark by hand leaves the number out.
 */

export type Made = {
  /** The kind and the key: `page order`. */
  readonly id: string;
  readonly text: string;
  /** What a person is asked to write below it, when it comes into a document for the first time. */
  readonly ask?: string | undefined;
};
export type Renewed = {
  readonly text: string;
  /** The ids of parts that are not as in the drawing: somebody changed them by hand, or one of their marks is gone. */
  readonly kept: readonly string[];
  /** Those of which nothing is in the drawing any more. */
  readonly gone: readonly string[];
};

/** The same number for the same words, however a formatter sets out its tables and lists. */
export function printOf(text: string): string {
  const said = text
    .replaceAll(/\s+/gu, '')
    .replaceAll(/-+/gu, '-')
    .replaceAll(/[*_\\]/gu, '');
  const sum = [...new TextEncoder().encode(said)].reduce(
    (hash, byte) => Math.imul(hash ^ byte, 0x01_00_01_93) >>> 0,
    0x81_1c_9d_c5,
  );
  return sum.toString(16).padStart(8, '0');
}
const commentOf = (text: string, isMdx: boolean): string =>
  isMdx ? `{/* ${text} */}` : `<!-- ${text} -->`;
export const askOf = (ask: string, isMdx: boolean): string => commentOf(`✎ ${ask}`, isMdx);
const markOf = (id: string, text: string, isMdx: boolean): string =>
  commentOf(`meguri:${id} ${printOf(text)}`, isMdx);
export const blockOf = ({ id, text }: Made, isMdx: boolean): string =>
  [markOf(id, text, isMdx), text, commentOf('/meguri', isMdx)].join('\n\n');

const [BEGIN, END] = [
  String.raw`^(?:<!--|\{\/\*)[^\S\r\n]*`,
  String.raw`[^\S\r\n]*(?:-->|\*\/\})[^\S\r\n]*$`,
];
const OPEN = String.raw`${BEGIN}meguri:(?!document )(?<kind>[a-z]+) (?<key>\S+)(?: (?<print>[\da-f]{8}))?${END}`;
const CLOSE = String.raw`${BEGIN}\/meguri${END}`;
const HEAD = new RegExp(String.raw`${BEGIN}meguri:document (?<said>.*?)${END}`, 'mu');

/** Code that shows such marks has none itself. As long as before, so that the places stay. */
const withoutCode = (text: string): string =>
  text.replaceAll(
    /^ {0,3}(?<fence>`{3,}|~{3,}).*\r?\n[\s\S]*?(?:^ {0,3}\k<fence>[`~]*[^\S\r\n]*$|(?![\s\S]))/gmu,
    (code) => code.replaceAll(/[^\n]/gu, ' '),
  );

type Found = {
  readonly id: string;
  readonly print: string | undefined;
  readonly from: number;
  readonly to: number;
  /** What stands between the marks. `undefined` when the second one is missing. */
  readonly body: string | undefined;
};
function foundIn(text: string): Found[] {
  const plain = withoutCode(text);
  const opens = [...plain.matchAll(new RegExp(OPEN, 'gmu'))];
  return opens.map(({ 0: mark, index, groups = {} }, i) => {
    const [from, begin] = [index, index + mark.length];
    const next = opens[i + 1]?.index ?? text.length;
    const close = new RegExp(CLOSE, 'mu').exec(plain.slice(begin, next));
    const id = `${groups['kind'] ?? ''} ${groups['key'] ?? ''}`;
    const { print } = groups;
    return close === null
      ? { id, print, from, to: begin, body: undefined }
      : {
          id,
          print,
          from,
          to: begin + close.index + close[0].length,
          body: text.slice(begin, begin + close.index),
        };
  });
}

/** What the head of a document says: its kind, its language, and each part that has been in it. */
export type Head = {
  readonly kind: string;
  readonly language: string;
  readonly known: readonly string[];
  /** The way from the document to the file of the drawing, as `wayBetween` gives it. */
  readonly from?: string | undefined;
};
const FROM = 'from:';
/** On one line without a space, and with nothing that ends a comment of HTML or MDX. */
const signed = (way: string): string =>
  encodeURI(way).replaceAll(/\*|-(?=-)/gu, (sign) => (sign === '*' ? '%2A' : '%2D'));
function unsigned(way: string): string | undefined {
  try {
    return decodeURIComponent(way);
  } catch {
    // Somebody wrote it by hand
    return undefined;
  }
}
export function headIn(text: string): Head | undefined {
  const said = HEAD.exec(withoutCode(text))?.groups?.['said']?.trim().split(/\s+/u);
  if (said === undefined) return undefined;
  const [kind = '', language = '', ...rest] = said;
  const from = rest.find((one) => one.startsWith(FROM));
  const known = rest.filter((one) => !one.startsWith(FROM)).map((one) => one.replace(':', ' '));
  return {
    kind,
    language,
    known,
    from: from === undefined ? undefined : unsigned(from.slice(FROM.length)),
  };
}
export const headOf = ({ kind, language, known, from }: Head, isMdx: boolean): string =>
  commentOf(
    `meguri:document ${[
      kind,
      language,
      ...(from === undefined ? [] : [FROM + signed(from)]),
      ...known.map((one) => one.replace(' ', ':')),
    ].join(' ')}`,
    isMdx,
  );
export const hasMarks = (text: string): boolean => foundIn(text).length > 0;

type Edit = { readonly from: number; readonly to: number; readonly text: string };
type Wanted = {
  /** Everything that can be made of the drawing, by its id. */
  readonly all: ReadonlyMap<string, Made>;
  /** What belongs into this document, in its order. Left out, only the marks that are there are filled. */
  readonly parts?: readonly Made[] | undefined;
  /** What stands in the place of a part that is gone, below its heading. */
  readonly goneNote: string;
  /** What may stand below a part that nobody has written about. */
  readonly asks: ReadonlySet<string>;
  /** The way to the drawing. Left out, the one that is there stays. */
  readonly from?: string | undefined;
  readonly isMdx: boolean;
};

/** The text with all that was made of the drawing as it is now. */
export function renewed(
  before: string,
  { all, parts, goneNote, asks, from: source, isMdx }: Wanted,
): Renewed {
  const found = foundIn(before);
  const head = headIn(before);
  const [kept, gone]: [string[], string[]] = [[], []];
  const isUnsaid = (text: string): boolean => text.trim() === '' || asks.has(text.trim());
  /** Whether nobody wrote anything below this part, nor below those after it that are gone too. */
  const isAloneAfter = (i: number): boolean => {
    const next = found.findIndex(({ id }, at) => at > i && all.has(id));
    const those = found.slice(i, next === -1 ? undefined : next);
    return those.every(({ to }, at) =>
      isUnsaid(before.slice(to, found[i + at + 1]?.from ?? before.length)),
    );
  };
  const change = ({ id, print, from, to, body }: Found, i: number): Edit[] => {
    const made = all.get(id);
    const isBlank = body?.trim() === '';
    if (body === undefined || (print === undefined && !isBlank)) {
      kept.push(id);
      return [];
    }
    const isOwn = isBlank || print === printOf(body);
    if (made !== undefined) {
      if (!isOwn && printOf(body) !== printOf(made.text)) {
        kept.push(id);
        return [];
      }
      // As it stands there, a formatter may have set it out
      const isSame = print === printOf(made.text) && printOf(body) === print;
      return isSame ? [] : [{ from, to, text: blockOf(made, isMdx) }];
    }
    const after = before.slice(to, found[i + 1]?.from ?? before.length);
    if (!isOwn || print === undefined) {
      gone.push(id);
      return [];
    }
    const isAlone = isUnsaid(after);
    const heading = /^#+ .*$/mu.exec(body)?.[0].trim();
    // Words may stand below all that a page had: they need its heading
    const isLed = heading?.startsWith('## ') === true && !isAloneAfter(i);
    if (isAlone && !isLed) return [{ from, to: to + after.length, text: '' }];
    if (heading === undefined) {
      const space = /^\s*/u.exec(after)?.[0].length ?? 0;
      return [{ from, to: to + space, text: '' }];
    }
    gone.push(id);
    const text = `${heading}\n\n> ${goneNote}`;
    return printOf(text) === print ? [] : [{ from, to, text: blockOf({ id, text }, isMdx) }];
  };
  const edits = found.flatMap(change);
  if (head !== undefined && parts !== undefined) {
    const present = new Set(found.map(({ id }) => id));
    const known = new Set(head.known);
    parts.forEach((part, i) => {
      // What somebody took out does not come back
      if (present.has(part.id) || known.has(part.id)) return;
      const next = parts
        .slice(i + 1)
        .map(({ id }) => found.find((one) => one.id === id))
        .find((one) => one !== undefined);
      const at = next?.from ?? before.length;
      const lead =
        next !== undefined || /\n\s*\n$/u.test(before) ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const text = [blockOf(part, isMdx), part.ask].filter((one) => one !== undefined).join('\n\n');
      edits.push({ from: at, to: at, text: `${lead}${text}${next === undefined ? '\n' : '\n\n'}` });
    });
    const own = parts.map(({ id }) => id);
    const now = [...own, ...gone.filter((id) => known.has(id))];
    const line = headOf({ ...head, known: now, from: source ?? head.from }, isMdx);
    const place = HEAD.exec(withoutCode(before));
    if (place !== null && place[0].trim() !== line)
      edits.push({ from: place.index, to: place.index + place[0].length, text: line });
  }
  const isWindows = before.includes('\r\n');
  const text = edits
    // Those at the same place stay in their order
    .toSorted((a, b) => a.from - b.from || a.to - b.to)
    .reduce(
      ({ said, at }, edit) => ({
        said:
          said +
          before.slice(at, edit.from) +
          (isWindows ? edit.text.replaceAll('\n', '\r\n') : edit.text),
        at: edit.to,
      }),
      { said: '', at: 0 },
    );
  const whole = text.said + before.slice(text.at);
  return { text: whole, kept, gone };
}
