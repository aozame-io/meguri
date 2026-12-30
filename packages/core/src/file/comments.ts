/** The comments of a page in a file. In a `.drawio` file they are JSON in an attribute of the cell that all others lie in. */
import { STANDINGS, type Comment, type Remark } from '../comment';
import { DiagramError } from './error';
import { commentId, flag, list, oneOf, partsOf, point, string, thingId, type Read } from './values';
import { onOutermost, type XmlElement } from './xml';

const COMMENTS = 'meguriComments';

const remark: Read<Remark> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const as = get('as', oneOf(...STANDINGS), undefined);
  return {
    id: need('id', commentId),
    by: need('by', string),
    at: need('at', string),
    text: need('text', string),
    ...(as === undefined ? {} : { as }),
    ...(get('edited', flag, false) ? { edited: true } : {}),
  };
};
export const readComment: Read<Comment> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    ...remark(value, at),
    on: get('on', thingId, undefined),
    place: need('place', point),
    done: get('done', flag, false) ? true : undefined,
    replies: get('replies', list(remark), []),
  };
};
/** As it is written, with what says nothing left out. */
export const commentAs = ({
  id,
  on,
  place,
  by,
  at,
  text,
  as,
  edited,
  done,
  replies,
}: Comment): object => ({
  id,
  on,
  place: [place.x, place.y],
  by,
  at,
  text,
  as,
  edited: edited === true ? true : undefined,
  done: done === true ? true : undefined,
  replies: replies.length === 0 ? undefined : replies,
});

const textOf = (comments: readonly Comment[] | undefined): string | undefined =>
  comments === undefined || comments.length === 0
    ? undefined
    : JSON.stringify(comments.map(commentAs));

/** Those that the outermost cell of a page carries. A text that is none of ours is left alone. */
export function commentsIn(around: XmlElement | undefined): readonly Comment[] | undefined {
  const text = around?.attrs[COMMENTS];
  if (text === undefined) return undefined;
  try {
    return list(readComment)(JSON.parse(text), COMMENTS);
  } catch (error) {
    if (error instanceof DiagramError || error instanceof SyntaxError) return undefined;
    throw error;
  }
}
export function withCommentsIn(element: XmlElement, comments?: readonly Comment[]): XmlElement {
  const before = element.name === 'mxCell' ? undefined : commentsIn(element);
  const text = textOf(comments);
  return text === textOf(before) ? element : onOutermost(element, COMMENTS, text);
}
