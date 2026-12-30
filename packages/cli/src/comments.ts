/** What people wrote on the drawing. The tool reads it, answers, and says that it is settled. */
import type { Comment, Diagram, Page } from '@meguri-dev/core';

import { ToldError } from './files';
import { naming } from './telling';

function linesOf({ id, on, by, text, done, replies }: Comment, { name, things }: Page): string[] {
  const thing = things.find((one) => one.id === on);
  const about = thing === undefined ? 'on the page' : `on ${naming(thing)}`;
  const said = [{ by, text }, ...replies].map((one) => `  ${one.by}: ${one.text}`);
  return [`${id} [${name}] ${about}${done === true ? ' (done)' : ''}`, ...said];
}
export function tellComments({ pages }: Diagram, all: boolean): string {
  const lines = pages.flatMap((page) =>
    (page.comments ?? [])
      .filter(({ done }) => all || done !== true)
      .flatMap((comment) => linesOf(comment, page)),
  );
  return lines.length === 0 ? 'there are no open comments' : lines.join('\n');
}

export type Answer = { readonly text: string; readonly by: string; readonly isDone: boolean };
export function answered(diagram: Diagram, id: string, { text, by, isDone }: Answer): Diagram {
  if (!diagram.pages.some(({ comments = [] }) => comments.some((one) => one.id === id)))
    throw new ToldError(`there is no comment ${id}`);
  const reply = { id: crypto.randomUUID(), by, at: new Date().toISOString(), text };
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
