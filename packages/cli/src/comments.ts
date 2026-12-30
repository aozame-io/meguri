/** Answers what people wrote on the drawing, and says that it is settled. */
import { CommentId, freshId, type Comment, type Diagram } from '@meguri-dev/core';

import { ToldError } from './files';

export type Answer = { readonly text: string; readonly by: string; readonly isDone: boolean };
export function answered(diagram: Diagram, id: string, { text, by, isDone }: Answer): Diagram {
  if (!diagram.pages.some(({ comments = [] }) => comments.some((one) => one.id === id)))
    throw new ToldError(`there is no comment ${id}`);
  const reply = { id: freshId(CommentId), by, at: new Date().toISOString(), text };
  const change = (comment: Comment): Comment =>
    comment.id === id
      ? {
          ...comment,
          done: isDone || comment.done,
          replies: text === '' ? comment.replies : [...comment.replies, reply],
        }
      : comment;
  return {
    ...diagram,
    pages: diagram.pages.map((page) => ({ ...page, comments: page.comments?.map(change) })),
  };
}
