/**
 * Says which part of a drawing is meant, in a few lines for the chat of an AI that has the file: the ids are those in
 * the file. It is the same in all languages, and nothing in it depends on a screen.
 */
import type { Comment } from './comment';
import { plain, type Diagram, type Page, type Thing } from './model';

const MOST_INSIDE = 3;

const line = (text: string): string => text.replaceAll(/\s+/gu, ' ').trim();
/** The beginning of a text is enough to know it again. */
function quoted(text: string): string {
  const whole = line(text);
  const start = /^.{60}(?=.)/su.exec(whole)?.[0];
  return JSON.stringify(start === undefined ? whole : `${start}…`);
}
const idOf = (id: string): string => `id=${/^[\w.:-]+$/u.test(id) ? id : JSON.stringify(id)}`;
const calledBy = (thing: Thing): string => line(thing.name ?? plain(thing.text));

function named(page: Page, thing: Thing): string {
  const form = thing.kind === 'shape' && thing.way === undefined ? thing.shape : 'path';
  const kind = thing.kind === 'shape' ? form : thing.kind;
  const own = calledBy(thing);
  if (own !== '') return `${kind} ${quoted(own)} ${idOf(thing.id)}`;
  // A group says nothing itself: what lies in it does
  const inside = page.things
    .filter(({ parent }) => parent === thing.id)
    .map(calledBy)
    .filter((text) => text !== '')
    .slice(0, MOST_INSIDE)
    .map(quoted);
  const around = inside.length === 0 ? '' : ` (around ${inside.join(', ')})`;
  return `${kind} ${idOf(thing.id)}${around}`;
}
function described(page: Page, thing: Thing): string {
  if (thing.kind !== 'line') return named(page, thing);
  const [from, to] = [thing.from, thing.to].map((end) => {
    const at = page.things.find(({ id }) => id === end.thing);
    return at === undefined ? 'nothing' : named(page, at);
  });
  return `${named(page, thing)}: from ${from ?? ''} to ${to ?? ''}`;
}
const placeOf = (page: Page, file = 'A drawing of meguri'): string =>
  `${file}, page ${quoted(page.name)} ${idOf(page.id)}`;

export type PointOptions = {
  /** The file that the drawing is in, best with the way to it: `docs/login.megu`. */
  readonly file?: string | undefined;
  /** The words that are meant, of the text of the only thing. */
  readonly passage?: string | undefined;
};
/** Points to things on a page, or without any to all of the page. */
export function pointTo(
  page: Page,
  ids: readonly string[],
  { file, passage = '' }: PointOptions = {},
): string {
  const chosen = new Set(ids);
  const words = passage.trim() === '' ? '' : `, only its words ${JSON.stringify(passage)}`;
  const things = page.things.filter(({ id }) => chosen.has(id));
  return [
    placeOf(page, file),
    ...things.map((one) => `- ${described(page, one)}${words}`),
    '',
  ].join('\n');
}

/** What was said, with the lines after the first one as far in. */
const said = ({ by, text }: Pick<Comment, 'by' | 'text'>): string =>
  `  ${by}: ${text.trim().replaceAll(/\r?\n/gu, '\n    ')}`;
function commented(page: Page, comment: Comment): string {
  const { id, on, place, replies } = comment;
  const thing = page.things.find((one) => one.id === on);
  const at =
    thing === undefined
      ? `at x=${String(place.x)} y=${String(place.y)}`
      : `on ${described(page, thing)}`;
  return [`- comment ${idOf(id)} ${at}`, said(comment), ...replies.map(said)].join('\n');
}
/** The comments that are not settled, on all pages. It is empty when there are none. */
export function openComments(
  { pages }: Pick<Diagram, 'pages'>,
  { file }: Pick<PointOptions, 'file'> = {},
): string {
  return pages
    .flatMap((page) => {
      const open = (page.comments ?? []).filter(({ done }) => done !== true);
      const all = open.map((comment) => commented(page, comment));
      return all.length === 0 ? [] : [`${[placeOf(page, file), ...all].join('\n')}\n`];
    })
    .join('\n');
}
