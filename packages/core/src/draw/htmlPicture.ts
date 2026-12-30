/**
 * HTML as a picture: laid out once where nothing of it can run, load or be reached, and kept as a PNG file. The HTML
 * goes along in a text of that file, so that it can be changed and drawn again.
 */
import { bytesOf } from '../bytes';
import type { Box } from '../canvas/geometry';
import type { Size } from '../canvas/view';
import { withPngText } from '../file/pngText';
import { cleanHtml, WINDOW_HEIGHT, type LeftOut } from './cleanHtml';
import { framePicture } from './framePicture';
import { HEAD, MOST_HTML_WIDTH, NAME, type HtmlSource } from './htmlKept';

/** More is no part of a drawing, but a file on its own. */
const MOST_LETTERS = 2_000_000;
/** How wide the window is for a page, and how wide a part of a page can get. */
const [PAGE_WIDTH, PART_WIDTH] = [1024, 800];
const MOST_HEIGHT = 5000;
/** So that it is still sharp when it is seen from near, and yet a canvas on a phone holds it. */
const [SHARP, MOST_DOTS, MOST_SIDE] = [3, 16_000_000, 8192];

export type HtmlLeftOut = LeftOut | 'below';
export type HtmlPicture = {
  readonly image: string;
  readonly size: Size;
  /** What was in the HTML and is not to be seen. */
  readonly left: readonly HtmlLeftOut[];
};
const scaleFor = ({ width, height }: Size): number =>
  Math.min(SHARP, Math.sqrt(MOST_DOTS / (width * height)), MOST_SIDE / Math.max(width, height));

function hiddenFrame(): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  // It can be read from here, but runs no script, sends no form and leads nowhere
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.setAttribute('aria-hidden', 'true');
  // A bar to scroll with would take some of its width
  frame.setAttribute('scrolling', 'no');
  frame.tabIndex = -1;
  frame.inert = true;
  Object.assign(frame.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    border: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    colorScheme: 'light',
    zIndex: '-1',
  });
  return frame;
}
const isClear = (color: string): boolean => /^rgba\(.*,\s*0\)$|^transparent$/u.test(color);
/** What a browser would show behind a page: the color of the page or of its body, and else white. */
function paperOf({ documentElement, body }: Document): string {
  const colors = [documentElement, body].map((one) => getComputedStyle(one).backgroundColor);
  return colors.find((color) => !isClear(color)) ?? '#ffffff';
}

/** The part of the page that something is seen in. The page is in a window of its first height. */
function partOf({ documentElement: root, body }: Document, isPage: boolean): Box {
  const { x, width } = body.getBoundingClientRect();
  const bottoms = Array.from(
    body.querySelectorAll('*'),
    (one) => one.getBoundingClientRect().bottom,
  );
  const last =
    body.getBoundingClientRect().bottom + Number.parseFloat(getComputedStyle(body).marginBottom);
  const height = root.scrollHeight > WINDOW_HEIGHT ? root.scrollHeight : Math.max(last, ...bottoms);
  return {
    x: isPage ? 0 : Math.max(0, Math.floor(x)),
    y: 0,
    width: Math.ceil(isPage ? root.scrollWidth : Math.max(width, body.scrollWidth)),
    height: Math.ceil(Math.min(height, Math.max(WINDOW_HEIGHT, root.scrollHeight))),
  };
}

/** Draws the HTML. `undefined` when there is nothing to be seen in it, or the browser gives no picture away. */
export async function htmlPicture(
  html: string,
  { width }: { width?: number | undefined } = {},
): Promise<HtmlPicture | undefined> {
  if (html.length > MOST_LETTERS) return undefined;
  const clean = cleanHtml(html, width);
  const frame = hiddenFrame();
  const resize = (wide: number, high: number): void => {
    frame.style.width = `${String(wide)}px`;
    frame.style.height = `${String(high)}px`;
  };
  const asked = width ?? (clean.isPage ? PAGE_WIDTH : PART_WIDTH);
  resize(asked, WINDOW_HEIGHT);
  try {
    const isLoaded = new Promise((resolve) => {
      frame.addEventListener('load', resolve, { once: true });
    });
    frame.srcdoc = clean.page;
    document.body.append(frame);
    await isLoaded;
    const inside = frame.contentDocument;
    if (inside === null) return undefined;
    const isWider = width === undefined && inside.documentElement.scrollWidth > asked;
    const wide = isWider ? Math.min(MOST_HTML_WIDTH, inside.documentElement.scrollWidth) : asked;
    if (isWider) resize(wide, WINDOW_HEIGHT);
    const all = partOf(inside, clean.isPage);
    const part = {
      ...all,
      width: width ?? Math.min(all.width, wide),
      height: Math.min(all.height, MOST_HEIGHT),
    };
    if (part.width < 1 || part.height < 1) return undefined;
    resize(wide, Math.max(WINDOW_HEIGHT, part.height));
    const drawn = await framePicture(frame, {
      scale: scaleFor(part),
      part,
      behind: clean.isPage ? paperOf(inside) : 'transparent',
      even: 'empty',
    });
    if (drawn === undefined) return undefined;
    const size = { width: part.width, height: part.height };
    const kept: HtmlSource = { html: clean.source, width, size };
    const text = encodeURIComponent(JSON.stringify(kept));
    return {
      image: HEAD + base64Of(withPngText(bytesOf(drawn.slice(HEAD.length)), NAME, text)),
      size,
      left: [...clean.left, ...(all.height > MOST_HEIGHT ? (['below'] as const) : [])],
    };
  } finally {
    frame.remove();
  }
}
/** In pieces: a function takes only so many letters at once. */
function base64Of(bytes: Uint8Array): string {
  const PIECE = 8192;
  const pieces = Array.from({ length: Math.ceil(bytes.length / PIECE) }, (_, i) =>
    String.fromCodePoint(...bytes.subarray(i * PIECE, (i + 1) * PIECE)),
  );
  return btoa(pieces.join(''));
}
