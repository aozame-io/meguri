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
  // In the drawing, Tab goes from shape to shape before it leaves. What has the focus there may be the field for a text
  const again = el.dataset.seen !== undefined && el.closest('[role="application"]') === null;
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

/** An editor has at least so many, and a drawing in a page of the app fewer. Beside one part of the editor there may be only a button. A picture of a drawing has nothing to press, and so no place to stop at. */
const LEAST_STOPS = `document.querySelector('[role="application"]') === null ? 0 : document.querySelector('[data-part]') !== null ? 2 : document.querySelector('.meguri-room') === null ? 10 : 5`;

async function tabOn(view: Bun.WebView): Promise<string[]> {
  const least = await view.evaluate<number>(LEAST_STOPS);
  const wrong = new Set<string>();
  // oxlint-disable-next-line no-restricted-syntax -- Tab を 1 回ずつ押し、一周したら止める
  for (let i = 0; i < MOST_STOPS; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- 1 つずつ進む
    await view.press('Tab');
    // oxlint-disable-next-line no-await-in-loop -- 同上
    const at = await view.evaluate<Focused>(FOCUSED);
    if (at === null || at.again)
      return i < least ? ['the Tab key reaches nearly nothing'] : [...wrong];
    if (!at.seen) wrong.add(`no focus line on ${at.name}`);
    if (at.size === 0) wrong.add(`the focus is on ${at.name}, which is not visible`);
  }
  return [...wrong, 'the focus does not get out'];
}
