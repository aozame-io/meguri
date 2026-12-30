/** Goes through the page of a story with the Tab key, for a11yDark.test.ts and highContrast.ts. */

/** The focused element, and whether a 2px line shows it: on it, on the next (a switch's track), or on the frame of a field. */
const FOCUSED = `(() => {
  const el = document.activeElement;
  if (el === null || el === document.body) return null;
  const lined = (x) => {
    if (x === null || x === undefined) return false;
    const { outlineStyle, outlineWidth } = getComputedStyle(x);
    return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2;
  };
  const up = el.matches('textarea, [role="textbox"]') ? [el.parentElement, el.parentElement?.parentElement] : [];
  const frame = up.find(lined);
  let seen = lined(el) || lined(el.nextElementSibling);
  if (!seen && frame !== undefined) {
    el.blur();
    seen = !lined(frame);
    el.focus();
  }
  const box = el.getBoundingClientRect();
  const name = el.getAttribute('aria-label') ?? (el.textContent.trim() || el.id);
  // In the drawing, Tab goes from shape to shape before it leaves. The field that waits there for what is typed belongs to it
  const isDrawing = el.matches('.meguri-canvas, .meguri-canvas > [role="textbox"]');
  const again = el.dataset.seen !== undefined && !isDrawing;
  el.dataset.seen = '';
  return { name: el.localName + ' ' + name, seen, again, size: box.width * box.height };
})()`;
type Focused = { name: string; seen: boolean; again: boolean; size: number } | null;

/** More than any story has, so that only a focus that is caught gets there. */
const MOST_STOPS = 400;

/**
 * The Tab key goes on from where the story had the focus, and past the end of the page to nothing. So
 * it starts from an element before all others: in the dialog when one is open, as the rest is inert.
 */
const START = `(() => {
  const start = document.createElement('span');
  start.id = 'tab-start';
  start.tabIndex = -1;
  (document.querySelector('dialog:modal') ?? document.body).prepend(start);
  start.focus();
  return document.activeElement === start;
})()`;

/** Goes through the story with the Tab key. Returns what is wrong: no focus line, or a focus that is not seen. */
export async function tabThrough(view: Bun.WebView): Promise<string[]> {
  if (!(await view.evaluate<boolean>(START))) return ['the focus cannot be put at its start'];
  try {
    return await tabOn(view);
  } finally {
    await view.evaluate(`document.querySelector('#tab-start')?.remove()`);
  }
}

/** An editor has at least so many. A drawing in a page of the app or under its text has fewer, and one with nothing on it nearly none. A picture of a drawing has nothing to press, and so no place to stop at. */
const LEAST_STOPS = `(() => {
  const drawing = document.querySelector('.meguri-canvas');
  if (drawing === null) return 0;
  // Beside one part of the editor (stories/parts) there may be only a button
  if (document.querySelector('[data-part]') !== null) return 2;
  if (document.querySelector('.meguri-room') === null && drawing.closest('[inert]') === null) return 10;
  return drawing.querySelector('[data-thing]') === null ? 2 : 5;
})()`;

/** In the drawing Tab chooses the next shape. What waits for its text and the panel beside it are drawn a moment later. */
const DRAWN = `document.activeElement?.closest('.meguri-canvas') ? new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(() => done(true)));
}) : true`;

async function tabOn(view: Bun.WebView): Promise<string[]> {
  const least = await view.evaluate<number>(LEAST_STOPS);
  const wrong = new Set<string>();
  // oxlint-disable-next-line no-restricted-syntax -- Tab を 1 回ずつ押し、一周したら止める
  for (let i = 0; i < MOST_STOPS; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- 1 つずつ進む
    await view.press('Tab');
    // oxlint-disable-next-line no-await-in-loop -- 同上
    await view.evaluate(DRAWN);
    // oxlint-disable-next-line no-await-in-loop -- 同上
    const at = await view.evaluate<Focused>(FOCUSED);
    if (at === null || at.again)
      return i < least ? ['the Tab key reaches nearly nothing'] : [...wrong];
    if (!at.seen) wrong.add(`no focus line on ${at.name}`);
    if (at.size === 0) wrong.add(`the focus is on ${at.name}, which is not visible`);
  }
  return [...wrong, 'the focus does not get out'];
}
