/**
 * A drawing in a link. All of it is behind the `#`, which a browser sends to no server. Whoever opens the link gets a copy
 * that belongs to nothing they have: it comes into their list with their first change.
 */
import { type InferOutput, fallback, maxLength, object, parse, pipe, string } from 'valibot';

import type { OpenedFile } from './disk';
import type { Told } from './history';
import { packed, unpacked } from './pack';

/** The number is that of the form: one that comes later may mean something else. */
const [START, FORM] = ['#drawing=', '1'];
/** What is read at most: the letters of the link, the bytes that come out of them, and the letters of the name. */
const [LETTERS, BYTES, NAME] = [2_000_000, 50_000_000, 200];

/** What is packed in a link, which anybody can have written. */
const ToldInLink = object({
  text: pipe(string(), maxLength(BYTES)),
  name: fallback(string(), ''),
});

/** Some chats cut off what is longer than the first, and some browsers do not open what is longer than the second. */
export const [CUT, LONGEST] = [4000, 60_000];

/** Where the app is for everybody. */
export const PUBLIC = 'https://aozame-io.github.io/meguri/app/';
/** The address of the app that a link opens: this one, or in a window of its own, which has no address, the public one. */
export function pageOf({ protocol, hostname, port, href }: Location | URL): string {
  const isOwn = !/^https?:$/u.test(protocol) || (hostname.endsWith('localhost') && port === '');
  return isOwn ? PUBLIC : href;
}

/** The link was cut off or changed on its way, or comes from a newer app. */
export class LinkError extends Error {
  override name = 'LinkError';
  readonly isNewer: boolean;
  constructor(isNewer: boolean) {
    super(isNewer ? 'the link is of a newer form' : 'the link is not whole');
    this.isNewer = isNewer;
  }
}

/** Letters that every program leaves as they are in a link. */
const lettersOf = (bytes: ArrayBuffer): string =>
  btoa([...new Uint8Array(bytes)].map((byte) => String.fromCodePoint(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/u, '');
const bytesOf = (letters: string): ArrayBuffer =>
  Uint8Array.from(
    atob(letters.replaceAll('-', '+').replaceAll('_', '/')),
    (letter) => letter.codePointAt(0) ?? 0,
  ).buffer;

export const hasDrawing = (hash: string): boolean => hash.startsWith(START);

/** `page` is the address of the app. */
export async function linkTo(page: string, { text, name }: Told): Promise<string> {
  const url = new URL(page);
  url.hash = `${START}${FORM}.${lettersOf(await packed(JSON.stringify({ name, text })))}`;
  return url.href;
}

export async function readLink(hash: string): Promise<OpenedFile> {
  // Behind it may be a bracket or a full stop of the message it came in
  const [, form, letters = ''] = /^(\d+)\.([\w-]*)/u.exec(hash.slice(START.length)) ?? [];
  if (form !== undefined && form !== FORM) throw new LinkError(true);
  if (letters === '' || letters.length > LETTERS) throw new LinkError(false);
  let told: InferOutput<typeof ToldInLink>;
  try {
    told = parse(ToldInLink, JSON.parse(await unpacked(bytesOf(letters), BYTES)));
  } catch {
    throw new LinkError(false);
  }
  const name = told.name.replaceAll(/\p{C}/gu, '').trim().slice(0, NAME);
  return { name, file: new File([told.text], name), place: undefined, fromLink: true };
}
