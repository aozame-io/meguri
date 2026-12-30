/** What people decided about a drawing, and what they have not, as parts of a document. */
import { NO_THING, type ThingId } from '../brands';
import { decisionOf, type Comment, type Remark } from '../comment';
import { plainly } from '../database/tableSheet';
import type { Diagram, Page } from '../model';
import type { Made } from './marks';
import { calledBy, keyOf, lines } from './texts';
import type { Words } from './words';

type At = { readonly page: Page; readonly words: Words };
const dayOf = ({ at }: Remark, { zone }: Words): string => {
  const time = new Date(at);
  // The way that Sweden writes a day is that of ISO
  return Number.isNaN(time.getTime()) ? '' : time.toLocaleDateString('sv-SE', { timeZone: zone });
};
function aboutOf({ on }: Comment, { page, words }: At): string {
  const things = new Map(page.things.map((thing) => [thing.id, thing]));
  const named = (id: ThingId | undefined): string => {
    const thing = things.get(id ?? NO_THING);
    if (thing === undefined || thing.kind === 'layer') return '';
    return calledBy(thing) || named(thing.parent);
  };
  const name = named(on).replaceAll(/\s+/gu, ' ');
  return plainly(name === '' ? page.name : `${words.quote(name)} (${page.name})`);
}
/** The first sentence, which is what was decided. */
function titleOf(text: string): string {
  const [first = ''] = text.trim().split(/\n|(?<=[。！？])|(?<=[.!?])\s/u);
  const title = first.trim().replace(/[.。]$/u, '');
  const start = /^.{59}(?=..)/su.exec(title)?.[0];
  return start === undefined ? title : `${start}…`;
}
const saidBy = ({ by, text }: Remark, { colon }: Words): string =>
  `- ${plainly(by)}${colon}${plainly(text)}`;
const listed = (title: string, remarks: readonly Remark[], words: Words): string[] =>
  remarks.length === 0 ? [] : [`### ${title}`, remarks.map((one) => saidBy(one, words)).join('\n')];
function decisionPart(comment: Comment, decided: Remark, at: At): Made {
  const { words } = at;
  const others = [comment, ...comment.replies].filter(({ id }) => id !== decided.id);
  const facts = [
    [words.about, aboutOf(comment, at)],
    [words.date, dayOf(decided, words)],
    [words.by, plainly(decided.by)],
  ];
  return {
    id: `decision ${keyOf(comment.id)}`,
    text: [
      `## ${plainly(titleOf(decided.text))}`,
      facts.map(([name, value]) => `- ${name ?? ''}${words.colon}${value ?? ''}`).join('\n'),
      `### ${words.reason}`,
      lines(decided.text),
      ...listed(
        words.objections,
        others.filter(({ as }) => as === 'objection'),
        words,
      ),
      ...listed(
        words.talk,
        others.filter(({ as }) => as !== 'objection'),
        words,
      ),
    ].join('\n\n'),
    ask: words.asks.decision,
  };
}

export type Talk = {
  /** All decisions in short, for a document about something else. */
  readonly decided: readonly Made[];
  readonly decisions: readonly Made[];
  readonly open: readonly Made[];
};
export function talkOf(diagram: Diagram, words: Words): Talk {
  const comments = diagram.pages.flatMap((page) =>
    (page.comments ?? []).map((comment) => ({ comment, at: { page, words } })),
  );
  const found = comments.flatMap(({ comment, at }) => {
    const decided = decisionOf(comment);
    return decided === undefined ? [] : [{ comment, decided, at }];
  });
  const open = comments.filter(
    ({ comment }) => decisionOf(comment) === undefined && comment.done !== true,
  );
  const about = (comment: Comment, at: At): string => `- ${aboutOf(comment, at)}${words.colon}`;
  return {
    decided:
      found.length === 0
        ? []
        : [
            {
              id: 'decisions all',
              text: [
                `## ${words.decisions}`,
                found
                  .map(({ comment, decided, at }) => {
                    const by = [dayOf(decided, words), plainly(decided.by)].filter(Boolean);
                    return `${about(comment, at)}${plainly(decided.text)} (${by.join(', ')})`;
                  })
                  .join('\n'),
              ].join('\n\n'),
            },
          ],
    decisions: found.map(({ comment, decided, at }) => decisionPart(comment, decided, at)),
    open:
      open.length === 0
        ? []
        : [
            {
              id: 'open all',
              text: [
                `## ${words.open}`,
                open
                  .map(({ comment, at }) =>
                    [
                      `${about(comment, at)}${plainly(comment.text)} (${plainly(comment.by)})`,
                      ...comment.replies.map((reply) => `  ${saidBy(reply, words)}`),
                    ].join('\n'),
                  )
                  .join('\n'),
              ].join('\n\n'),
            },
          ],
  };
}
