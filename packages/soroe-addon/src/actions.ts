/** What a play function does to a page, in the words on the page: `Email: ada`, `Continue`, and the keys: `↓`. */

const CONTROLS =
  'button, a, summary, label, input, select, textarea, [role="button"], [role="link"], [role="tab"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role^="menuitem"]';
/** A click only puts the cursor in them. */
const TYPED =
  'textarea, select, input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="image"])';
const LONGEST = 32;

const isElement = (v: unknown): v is Element =>
  typeof v === 'object' && v !== null && 'nodeType' in v && v.nodeType === 1;

function short(text: string): string {
  const line = text.replaceAll(/\s+/gu, ' ').trim();
  return line.length > LONGEST ? `${line.slice(0, LONGEST - 1)}…` : line;
}

const HELD = 'input, select, textarea, [role="listbox"]';
/** What a label says, without what the field in it holds: a `select` has all of its options as text. */
function saidBy(label: Element | null | undefined): string {
  if (label === null || label === undefined) return '';
  const said = label.getAttribute('aria-label');
  if (said !== null) return said;
  if (label.matches(HELD)) return '';
  const copy = label.cloneNode(true);
  if (!isElement(copy)) return '';
  copy.querySelectorAll(HELD).forEach((field) => {
    field.remove();
  });
  return copy.textContent;
}

/** The name of a control, about as a screen reader says it. */
export function nameOf(el: Element): string {
  const find = (selector: string): Element | null => el.ownerDocument.querySelector(selector);
  const byId = (el.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/u)
    .map((id) => (id === '' ? '' : saidBy(find(`#${CSS.escape(id)}`))))
    .join(' ');
  const id = el.getAttribute('id');
  const label =
    el.closest('label') ?? (id === null ? null : find(`label[for="${CSS.escape(id)}"]`));
  const isField = el.matches('input, select, textarea');
  const candidates = [
    byId,
    el.getAttribute('aria-label'),
    isField ? saidBy(label) : el.textContent,
    el.querySelector('img[alt]')?.getAttribute('alt'),
    el.getAttribute('placeholder'),
    el.getAttribute('title'),
    isField && !el.matches(TYPED) ? el.getAttribute('value') : undefined,
  ];
  return short(candidates.find((c) => (c ?? '').trim() !== '') ?? '');
}

function valueOf(field: Element): string {
  if (field.matches('select')) {
    const options = [...field.querySelectorAll('option')];
    return short(options.find((o) => o.selected)?.textContent ?? '');
  }
  const value = String(Reflect.get(field, 'value') ?? '');
  return field.matches('[type="password"]') && value !== '' ? '•••' : short(value);
}

function targetOf(e: Event): Element | undefined {
  const [target] = e.composedPath();
  return isElement(target) ? target : undefined;
}

const SIGNS: Readonly<Record<string, string>> = {
  ArrowDown: '↓',
  ArrowUp: '↑',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  ' ': 'Space',
};
const UNSAID = new Set(['Shift', 'Control', 'Alt', 'Meta', 'Process', 'Unidentified', 'Dead']);
const WRITING = new Set(['Backspace', 'Delete']);

/** A key as it stands on a keyboard. `undefined` for one that only writes: the field tells that. */
function keyOf(e: KeyboardEvent, target: Element): string | undefined {
  const { key, ctrlKey, metaKey, altKey, shiftKey } = e;
  if (e.isComposing || UNSAID.has(key)) return undefined;
  const isLetter = key.length === 1;
  const isChord = ctrlKey || metaKey || altKey;
  const isTyped = target.matches(`${TYPED}, [contenteditable]:not([contenteditable="false"])`);
  if (isTyped && !isChord && (isLetter || WRITING.has(key))) return undefined;
  return [
    ...(ctrlKey ? ['Ctrl'] : []),
    ...(metaKey ? ['⌘'] : []),
    ...(altKey ? ['Alt'] : []),
    // The letter shows it already, unless something else is held as well
    ...(shiftKey && (!isLetter || isChord) ? ['Shift'] : []),
    SIGNS[key] ?? (isLetter && isChord ? key.toUpperCase() : key),
  ].join('+');
}

type Done = { readonly on: Element; readonly words: string; readonly isKey: boolean };

/** Listens to the page. `take()` gives what was done since the last call. */
export function watchActions(page: Document): { take: () => string[] } {
  let done: Done[] = [];
  const known = new Map<Element, unknown>();
  /** By control: a field that is typed into letter by letter is one action. */
  const say = (on: Element, words: string): void => {
    // The keys that led to it say nothing more
    const last = done.findLastIndex((one) => !one.isKey || !on.contains(one.on));
    done = done.slice(0, last + 1).filter((one) => one.isKey || one.on !== on);
    done.push({ on, words, isKey: false });
  };
  const filled = (e: Event): void => {
    const field = targetOf(e);
    if (field?.matches(TYPED) !== true) return;
    // `change` comes when the field is left, with what `input` has told already
    const value: unknown = Reflect.get(field, 'value');
    if (known.has(field) && known.get(field) === value) return;
    known.set(field, value);
    const name = nameOf(field);
    say(field, name === '' ? valueOf(field) : `${name}: ${valueOf(field)}`);
  };
  page.addEventListener('input', filled, true);
  page.addEventListener('change', filled, true);
  page.addEventListener(
    'keydown',
    (e) => {
      const on = targetOf(e);
      const words = on === undefined ? undefined : keyOf(e, on);
      if (on !== undefined && words !== undefined) done.push({ on, words, isKey: true });
    },
    true,
  );
  page.addEventListener(
    'click',
    (e) => {
      const control = targetOf(e)?.closest(CONTROLS);
      // A click on a label comes again, from its field
      if (control === null || control === undefined || control.matches(`label, ${TYPED}`)) return;
      const name = nameOf(control);
      if (name !== '') say(control, name);
    },
    true,
  );
  return {
    take: () => {
      const words = done.map((one) => one.words);
      done = [];
      return words;
    },
  };
}
