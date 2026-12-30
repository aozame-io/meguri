/** What a story in a frame says of its size, since a page cannot look into a frame from elsewhere. */
import type { Size } from '../canvas/view';
import { isRecord } from './values';

const LEAST = 16;
const MOST = 4000;
const side = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MOST, Math.max(LEAST, Math.ceil(value)))
    : undefined;

/** Storybook writes a text, and Soroe since 0.1.0-alpha.10 a value. */
function sizeIn(message: unknown): Readonly<Record<string, unknown>> | undefined {
  if (typeof message === 'string') {
    if (!message.includes('iframe.resize')) return undefined;
    try {
      const read: unknown = JSON.parse(message);
      return isRecord(read) && read['context'] === 'iframe.resize' ? read : undefined;
    } catch {
      return undefined;
    }
  }
  return isRecord(message) && message['type'] === 'soroe/story-size' ? message : undefined;
}

/** The smallest window that holds the story; `undefined` when the message is about something else. */
export function storySize(message: unknown): Size | undefined {
  const size = sizeIn(message);
  const [width, height] = [side(size?.['width']), side(size?.['height'])];
  return width === undefined || height === undefined ? undefined : { width, height };
}
