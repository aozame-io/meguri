/** Answers what people wrote on the drawing, and says that it is settled. */
import {
  CommentId,
  freshId,
  STANDINGS,
  type Comment,
  type Diagram,
  type Remark,
  type Standing,
  type ThingId,
} from '@meguri-dev/core';

import { ToldError } from './files';

type Said = { readonly text: string; readonly by: string; readonly as?: Standing | undefined };
export type Answer = Said & { readonly isDone: boolean };
const remarkOf = ({ text, by, as }: Said): Remark => ({
  id: freshId(CommentId),
  by,
  at: new Date().toISOString(),
  text,
  ...(as === undefined ? {} : { as }),
});
export function answered(diagram: Diagram, id: string, { isDone, ...said }: Answer): Diagram {
  if (!diagram.pages.some(({ comments = [] }) => comments.some((one) => one.id === id)))
    throw new ToldError(`there is no comment ${id}`);
  const reply = remarkOf(said);
  const change = (comment: Comment): Comment =>
    comment.id === id
      ? {
          ...comment,
          done: isDone || comment.done,
          replies: said.text === '' ? comment.replies : [...comment.replies, reply],
        }
      : comment;
  return {
    ...diagram,
    pages: diagram.pages.map((page) => ({ ...page, comments: page.comments?.map(change) })),
  };
}

/** Writes one on a shape, and says which one it is. */
export function commentedOn(
  diagram: Diagram,
  page: number,
  on: ThingId,
  said: Said,
): { readonly diagram: Diagram; readonly id: CommentId } {
  const isThere = diagram.pages[page]?.things.some(({ id, kind }) => id === on && kind === 'shape');
  if (isThere !== true) throw new ToldError(`there is no shape ${on} on this page`);
  if (said.text === '') throw new ToldError('say something');
  const comment = { ...remarkOf(said), on, place: { x: 1, y: 0 }, replies: [] };
  const pages = diagram.pages.map((one, at) =>
    at === page ? { ...one, comments: [...(one.comments ?? []), comment] } : one,
  );
  return { diagram: { ...diagram, pages }, id: comment.id };
}

/** What `--as` says that a remark is. */
export function standingOf(as: string | undefined): Standing | undefined {
  const found = STANDINGS.find((one) => one === as);
  if (as !== undefined && found === undefined)
    throw new ToldError(`--as is one of ${STANDINGS.join(', ')}`);
  return found;
}
