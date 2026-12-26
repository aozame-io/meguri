/** What a story in a frame says of its size, since a page cannot look into a frame from elsewhere. Soroe does since 0.1.0-alpha.10. */
import type { Size } from '../canvas/view';
import { isRecord } from './values';

const LEAST = 16;
const MOST = 4000;
const side = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MOST, Math.max(LEAST, Math.ceil(value)))
    : undefined;

/** The smallest window that holds the story; `undefined` when the message is about something else. */
export function storySize(message: unknown): Size | undefined {
  if (!isRecord(message) || message['type'] !== 'soroe/story-size') return undefined;
  const [width, height] = [side(message['width']), side(message['height'])];
  return width === undefined || height === undefined ? undefined : { width, height };
}
