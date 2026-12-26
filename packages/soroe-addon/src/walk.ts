/** Plays stories out of sight, and notes what the page looks like at every stop. */
import { walkPlay } from '@soroe/soroe/preview-api';

import { watchActions } from './actions';
import { entryIn, isEntry } from './json';
import { lookOf } from './look';
import type { Play, Stop } from './plays';

import s from './playsPart.module.css';

export type PlayedStory = { readonly id: string; readonly name: string };

const PHONE = { width: 390, height: 720 };
const LOWEST = 120;
/** Around the story in its window. */
const SPACE = 32;
const ROOT = 'storybook-root';

/** `parameters.flow`: `{ disable: true }`, or the window of the screens (`{ screen: { width, height } }`). */
export type Settings = {
  readonly isOff: boolean;
  readonly width: number;
  /** Left out, as high as the stories need. */
  readonly height: number | undefined;
};
const pixels = (value: unknown): number | undefined =>
  typeof value === 'number' && value > 0 ? value : undefined;
export function settingsOf(parameter: unknown): Settings {
  const given = isEntry(parameter) ? parameter : {};
  const { width, height } = entryIn(given, 'screen');
  return {
    isOff: given['disable'] === true,
    width: pixels(width) ?? PHONE.width,
    height: pixels(height),
  };
}

/** How high the page is, without the empty rest of the window. Something over the page needs all of it. */
function heightOf({ body }: Document): number {
  const seen = [...body.children].filter(
    (element) => element.id === ROOT || element.getClientRects().length > 0,
  );
  const root = seen.find(({ id }) => id === ROOT);
  if (root === undefined || seen.length > 1) return PHONE.height;
  const boxes = Array.from(root.children, (element) => element.getBoundingClientRect());
  if (boxes.length === 0) return LOWEST;
  const top = Math.min(...boxes.map((box) => box.top));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return Math.min(PHONE.height, Math.max(LOWEST, Math.ceil(bottom - top) + SPACE));
}

async function walkOne(
  place: HTMLElement,
  { id, name }: PlayedStory,
  settings: Settings,
): Promise<{ play: Play; height: number }> {
  const frame = document.createElement('iframe');
  frame.className = s['walk'] ?? '';
  frame.tabIndex = -1;
  frame.ariaHidden = 'true';
  frame.width = String(settings.width);
  frame.height = String(settings.height ?? PHONE.height);
  place.append(frame);
  const stops: Stop[] = [];
  let height = LOWEST;
  let actions: ReturnType<typeof watchActions> | undefined;
  await walkPlay(frame, id, ({ done, document: page }) => {
    actions ??= watchActions(page);
    const words = actions.take();
    stops.push({ until: done.length, label: done.at(-1) ?? '', look: lookOf(page), words });
    height = Math.max(height, heightOf(page));
  });
  frame.remove();
  return { play: { id, name, stops }, height };
}

export type Walked = {
  readonly plays: readonly Play[];
  readonly size: { readonly width: number; readonly height: number };
};
export async function walk(
  place: HTMLElement,
  stories: readonly PlayedStory[],
  settings: Settings,
): Promise<Walked> {
  // They wait for each other: two at once would take each other's focus
  const walked = await Promise.all(stories.map((story) => walkOne(place, story, settings)));
  return {
    plays: walked.map(({ play }) => play),
    size: {
      width: settings.width,
      height: settings.height ?? Math.max(...walked.map(({ height }) => height)),
    },
  };
}
