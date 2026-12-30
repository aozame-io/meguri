/** What a story in a frame says of its size, since a page cannot look into a frame from elsewhere. */
import {
  finite,
  literal,
  number,
  object,
  parseJson,
  pipe,
  safeParse,
  startsWith,
  toMaxValue,
  toMinValue,
  transform,
  union,
} from 'valibot';

import type { Size } from '../canvas/view';
import { textUpTo } from '../outside';

const LEAST = 16;
const MOST = 4000;
/** A message with a size is short: one of a megabyte is not read. */
const LONGEST = 10_000;
const Side = pipe(
  number(),
  finite(),
  transform((side) => Math.ceil(side)),
  toMinValue(LEAST),
  toMaxValue(MOST),
);
const SIZE = { width: Side, height: Side };
/** Storybook writes a text, and Soroe since 0.1.0-alpha.10 a value. */
const Message = union([
  object({ type: literal('soroe/story-size'), ...SIZE }),
  pipe(
    textUpTo(LONGEST),
    startsWith('{'),
    parseJson(),
    object({ context: literal('iframe.resize'), ...SIZE }),
  ),
]);

/** The smallest window that holds the story; `undefined` when the message is about something else. */
export function storySize(message: unknown): Size | undefined {
  const { success, output } = safeParse(Message, message);
  return success ? { width: output.width, height: output.height } : undefined;
}
