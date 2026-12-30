/**
 * Says which part of a drawing is meant, in a few lines for the chat of an AI that has the file: the ids are those in
 * the file, where it has any. It is the same in all languages, and nothing in it depends on a screen.
 */
import { decisionOf, type Comment, type Remark } from './comment';
import { plain, type Diagram, type Page, type Thing } from './model';

const MOST_INSIDE = 3;

const line = (text: string): string => text.replaceAll(/\s+/gu, ' ').trim();
/** The beginning of a text is enough to know it again. */
function quoted(text: string): string {
  const whole = line(text);
  const start = /^.{60}(?=.)/su.exec(whole)?.[0];
  return JSON.stringify(start === undefined ? whole : `${start}…`);
}
const bare = (id: string): string => (/^[\w.:/>-]+$/u.test(id) ? id : JSON.stringify(id));
const idOf = (id: string): string => `id=${bare(id)}`;
/** Files of a text that is read into a drawing: their things get other ids each time, so only the words count. */
const BARE = /\.(?:mdx?|markdown|mmd|mermaid|sql|ts|puml|plantuml|pu)$/iu;
type Place = { readonly page: Page; readonly file: string | undefined };
const isBare = ({ file = '' }: Place): boolean => BARE.test(file);
const calledBy = (thing: Thing): string => line(thing.name ?? plain(thing.text));

/** What it is found by in the file: its id, or what the text calls it and what it lies in. */
function foundBy(place: Place, thing: Thing): string {
  if (!isBare(place)) return ` ${idOf(thing.id)}`;
  // Such as `users/id` for a column, or `start` for a step of a flowchart
  if (thing.told?.key !== undefined) return ` key=${bare(thing.told.key)}`;
  const home = place.page.things.find(({ id }) => id === thing.parent);
  const around = home === undefined ? '' : calledBy(home);
  return around === '' ? '' : ` in ${quoted(around)}`;
}
function named(place: Place, thing: Thing): string {
  const form = thing.kind === 'shape' && thing.way === undefined ? thing.shape : 'path';
  const kind = thing.kind === 'shape' ? form : thing.kind;
  const own = calledBy(thing);
  if (own !== '') return `${kind} ${quoted(own)}${foundBy(place, thing)}`;
  // A group says nothing itself: what lies in it does
  const inside = place.page.things
    .filter(({ parent }) => parent === thing.id)
    .map(calledBy)
    .filter((text) => text !== '')
    .slice(0, MOST_INSIDE)
    .map(quoted);
  const around = inside.length === 0 ? '' : ` (around ${inside.join(', ')})`;
  return `${kind}${foundBy(place, thing)}${around}`;
}
function described(place: Place, thing: Thing): string {
  if (thing.kind !== 'line') return named(place, thing);
  const [from, to] = [thing.from, thing.to].map((end) => {
    const at = place.page.things.find(({ id }) => id === end.thing);
    return at === undefined ? 'nothing' : named(place, at);
  });
  return `${named(place, thing)}: from ${from ?? ''} to ${to ?? ''}`;
}
const placeOf = (place: Place): string =>
  `${place.file ?? 'A drawing of meguri'}, page ${quoted(place.page.name)}${isBare(place) ? '' : ` ${idOf(place.page.id)}`}`;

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
  const place = { page, file };
  const chosen = new Set(ids);
  const words = passage.trim() === '' ? '' : `, only its words ${JSON.stringify(passage)}`;
  const things = page.things.filter(({ id }) => chosen.has(id));
  return [placeOf(place), ...things.map((one) => `- ${described(place, one)}${words}`), ''].join(
    '\n',
  );
}

/** What was said, with the lines after the first one as far in. */
const said = ({ by, as, text }: Remark): string =>
  `  ${by}${as === undefined ? '' : ` (${as})`}: ${text.trim().replaceAll(/\r?\n/gu, '\n    ')}`;
function commented(where: Place, comment: Comment): string {
  const { id, on, place, done, replies } = comment;
  const thing = where.page.things.find((one) => one.id === on);
  const at =
    thing === undefined
      ? `at x=${String(place.x)} y=${String(place.y)}`
      : `on ${described(where, thing)}`;
  return [
    `- comment ${idOf(id)}${done === true ? ' (settled)' : ''} ${at}`,
    said(comment),
    ...replies.map(said),
  ].join('\n');
}
type Listed = Pick<Diagram, 'pages'>;
type ListOptions = Pick<PointOptions, 'file'>;
function listed({ pages }: Listed, file: string | undefined, is: (one: Comment) => boolean) {
  return pages
    .flatMap((page) => {
      const found = (page.comments ?? []).filter(is);
      const all = found.map((comment) => commented({ page, file }, comment));
      return all.length === 0 ? [] : [`${[placeOf({ page, file }), ...all].join('\n')}\n`];
    })
    .join('\n');
}
/** The comments that are not settled, on all pages. It is empty when there are none. */
export const openComments = (diagram: Listed, { file }: ListOptions = {}): string =>
  listed(diagram, file, ({ done }) => done !== true);
/** What was decided about the drawing, on all pages, with what was said for and against it. It is empty when there is nothing. */
export const decisions = (diagram: Listed, { file }: ListOptions = {}): string =>
  listed(diagram, file, (one) => decisionOf(one) !== undefined);
