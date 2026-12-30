/** The keys with Ctrl (⌘), and the letters of the tools, work from the panels around the drawing too: after a click on a button the focus is there. */

/** What takes keys itself: a field, or a list to choose from. */
const TAKES = 'input:not([type="checkbox"], [type="radio"]), textarea, select, [contenteditable]';

/** Whether the focus is on something of the editor around the drawing that leaves such keys to it. */
export const isBeside = (
  host: HTMLElement,
  whole: Element | null,
  target: EventTarget | null,
): boolean =>
  target instanceof Element &&
  // Behind the text that it is in, the drawing takes nothing
  host.closest('[inert]') === null &&
  !host.contains(target) &&
  whole?.contains(target) === true &&
  target.closest(TAKES) === null;

/** A letter goes to an entry that begins with it here, or a window has it to itself. */
const FINDS = 'dialog, [popover], [role="dialog"], [role="menu"], [role="tree"], [role="listbox"]';

/** Whether a key is a letter that what has the focus beside the drawing does nothing with. */
export const isLetterFree = ({ key, target, altKey }: KeyboardEvent): boolean =>
  key.length === 1 &&
  key !== ' ' &&
  !altKey &&
  target instanceof Element &&
  target.closest(FINDS) === null;
