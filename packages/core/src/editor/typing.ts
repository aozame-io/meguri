/** The field in which the text of a thing is typed, over the place where it stands. */
import { add, type Box, type Point } from '../canvas/geometry';
import { toScreen } from '../canvas/view';
import { besideLine } from '../lines/route';
import { plain, type RichText, type TextLook, type Thing } from '../model';
import { settledLetters, type Letters, type LetterSign } from '../runs';
import { familyOf, isOnLine, textBox } from '../shapes/place';
import { isComposing } from './composing';
import { withRoom } from './diamonds';
import type { Editor } from './editor';
import { removed, withText, withTextLook } from './edits';
import { createLetterField, type LetterField } from './letterField';

type Place = { readonly box: Box; readonly look: TextLook };
/** The box on the sheet that the text has, before it is turned. */
function placeOf(editor: Editor, thing: Thing): Place | undefined {
  const scene = editor.scene();
  if (thing.kind === 'line') {
    const points = scene.lines.get(thing.id)?.points ?? [];
    const spot: Point = add(besideLine(points, thing.textAt), thing.textBy);
    return {
      look: (scene.lines.get(thing.id)?.ruled ?? thing).textLook,
      box: { x: spot.x - 70, y: spot.y - 10, width: 140, height: 20 },
    };
  }
  const placed = scene.placed.get(thing.id);
  if (thing.kind !== 'shape' || placed === undefined) return undefined;
  const { box } = placed;
  const { beside } = thing.textLook;
  const area = textBox(placed);
  const wide = Math.max(area.width, 60);
  return {
    look: (placed.ruled ?? thing).textLook,
    box: {
      x: box.x + area.x + (area.width - wide) / 2 + beside.x * box.width,
      y: box.y + area.y + beside.y * box.height,
      width: wide,
      height: area.height,
    },
  };
}

export type Typing = {
  /** Opens, moves or closes the field, as the state of the editor says. */
  draw: () => void;
  /** Gives the chosen letters another look; `undefined` makes them as the rest is. */
  change: (letters: Letters | undefined) => void;
  /** The buttons for the letters, which are put beside the field, and in which the focus may be while it is open. */
  barOn: (bar: HTMLElement | undefined) => void;
  destroy: () => void;
};
/** With Ctrl or ⌘; the last one with Shift too. */
const KEYS: Readonly<Record<string, LetterSign>> = {
  b: 'bold',
  i: 'italic',
  u: 'underline',
  X: 'strike',
};
export type TypingOptions = {
  className: string | undefined;
  label: () => string;
  /** The field is gone: the keyboard goes back to the drawing. */
  done: () => void;
  /** Tab was pressed: where the typing goes on, when there is such a place. */
  next?: ((id: string, by: 1 | -1) => void) | undefined;
};

const GAP = 8;
/** Puts the buttons over the field, or under it where there is no room, and never out of the drawing. */
function putBeside(bar: HTMLElement, field: HTMLElement, host: HTMLElement): void {
  const [whole, own, from] = [host, field, bar.offsetParent ?? host].map((one) =>
    one.getBoundingClientRect(),
  );
  if (whole === undefined || own === undefined || from === undefined) return;
  bar.style.maxWidth = `${String(whole.width - 2 * GAP)}px`;
  const { offsetWidth: wide, offsetHeight: high } = bar;
  const over = own.top - high - GAP;
  const under = Math.min(own.bottom + GAP, whole.bottom - high - GAP);
  const x = Math.max(whole.left + GAP, Math.min(own.left, whole.right - wide - GAP));
  const y = over >= whole.top + GAP ? over : under;
  bar.style.left = `${String(x - from.left)}px`;
  bar.style.top = `${String(y - from.top)}px`;
}

export function createTyping(host: HTMLElement, editor: Editor, options: TypingOptions): Typing {
  let open: { id: string; field: LetterField; before: RichText } | undefined;
  let bar: { element: HTMLElement; stop: AbortController } | undefined;
  const sheet = host.ownerDocument;

  const place = (): void => {
    if (open === undefined) return;
    const { element } = open.field;
    const thing = editor.page().things.find((one) => one.id === open?.id);
    const found = thing === undefined ? undefined : placeOf(editor, thing);
    if (found === undefined) return;
    const { view } = editor.state();
    const { box, look } = found;
    const corner = toScreen(view, box);
    const size = Math.max(10, look.size * view.scale);
    Object.assign(element.style, {
      width: `${String(box.width * view.scale)}px`,
      fontSize: `${String(size)}px`,
      fontFamily: look.family,
      fontWeight: look.bold ? 'bold' : 'normal',
      fontStyle: look.italic ? 'italic' : 'normal',
      textAlign: look.align,
      lineHeight: String(look.lineHeight),
      letterSpacing: `${String(look.letterSpacing * view.scale)}px`,
      height: '0px',
    });
    // As high as what is typed, around the same middle as the text it stands for
    const high = Math.max(element.scrollHeight, size * look.lineHeight + 6);
    const spare = box.height * view.scale - high;
    const down = { top: 0, middle: spare / 2, bottom: spare }[look.valign];
    Object.assign(element.style, {
      height: `${String(high)}px`,
      left: `${String(corner.x)}px`,
      top: `${String(corner.y + down)}px`,
    });
    if (bar !== undefined) putBeside(bar.element, element, host);
  };
  const close = (): void => {
    if (open === undefined) return;
    const { id, field, before } = open;
    open = undefined;
    const text = field.text();
    const hadFocus =
      field.element === sheet.activeElement || bar?.element.contains(sheet.activeElement) === true;
    field.destroy();
    editor.set({ typing: undefined });
    const thing = editor.page().things.find((one) => one.id === id);
    const isGone =
      thing?.kind === 'shape' &&
      plain(text).trim() === '' &&
      (thing.shape === 'text' || isOnLine(familyOf(editor.page().things), thing));
    if (isGone) editor.edit((page) => removed(page, [id]));
    else if (thing !== undefined && JSON.stringify(text) !== JSON.stringify(before))
      editor.edit((page) => {
        if (thing.kind === 'layer') return page;
        const settled = settledLetters(text, thing.textLook);
        const next = withTextLook(withText(page, id, settled.text), [id], settled.look);
        return withRoom(next, [id], editor.measure);
      });
    if (hadFocus) options.done();
  };
  const keys = (event: KeyboardEvent): void => {
    // Everything that is typed here is for the field, not for the drawing under it
    event.stopPropagation();
    // Enter and Escape of an input method choose or drop its suggestion
    if (isComposing(event) || open === undefined) return;
    const { field, id } = open;
    const { key } = event;
    const isShortcut = event.ctrlKey || event.metaKey;
    const sign = KEYS[event.shiftKey ? key.toUpperCase() : key.toLowerCase()];
    if (isShortcut && !event.altKey && sign !== undefined) field.toggle(sign);
    else if (isShortcut && key.toLowerCase() === 'z') field.step(event.shiftKey ? 1 : -1);
    else if (isShortcut && key.toLowerCase() === 'y') field.step(1);
    else if (event.altKey && key === 'F10') bar?.element.querySelector('button')?.focus();
    else if (key === 'Tab') {
      close();
      options.next?.(id, event.shiftKey ? -1 : 1);
    } else if (key === 'Escape' || (key === 'Enter' && isShortcut)) close();
    else return;
    event.preventDefault();
  };
  const isHere = (target: EventTarget | null): boolean =>
    target instanceof Node &&
    (bar?.element.contains(target) === true || open?.field.element.contains(target) === true);
  const left = ({ relatedTarget }: FocusEvent): void => {
    if (!isHere(relatedTarget)) close();
  };
  const choose = (): void => {
    const letters = open?.field.seen();
    if (JSON.stringify(letters) !== JSON.stringify(editor.state().letters)) editor.set({ letters });
  };
  const begin = (id: string, before: RichText, look: TextLook): void => {
    const field = createLetterField({
      page: sheet,
      text: before,
      look,
      onInput: place,
      onChoose: choose,
    });
    const { element } = field;
    if (options.className !== undefined) element.className = options.className;
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-multiline', 'true');
    element.setAttribute('aria-label', options.label());
    element.addEventListener('keydown', keys);
    element.addEventListener('blur', left);
    host.append(element);
    open = { id, field, before };
    place();
    field.focus();
    choose();
  };

  return {
    draw() {
      const { typing } = editor.state();
      if (open !== undefined && typing !== open.id) {
        // Undone or taken away from under the field: what was typed goes with it
        const { field } = open;
        open = undefined;
        field.destroy();
      }
      const thing = editor.page().things.find((one) => one.id === typing);
      const look = thing === undefined ? undefined : placeOf(editor, thing)?.look;
      if (open === undefined && thing !== undefined && look !== undefined)
        begin(thing.id, thing.text, look);
      else place();
    },
    change: (letters) => open?.field.change(letters),
    barOn(element) {
      bar?.stop.abort();
      bar = undefined;
      if (element === undefined) return;
      const stop = new AbortController();
      const { signal } = stop;
      bar = { element, stop };
      // A press on a button leaves the focus and the chosen letters where they are
      element.addEventListener('mousedown', (event) => event.preventDefault(), { signal });
      element.addEventListener('focusout', left, { signal });
      element.addEventListener(
        'keydown',
        (event) => {
          event.stopPropagation();
          if (event.key !== 'Escape') return;
          event.preventDefault();
          open?.field.focus();
        },
        { signal },
      );
      place();
    },
    // What was typed so far is kept: the app may take the editor away at any time
    destroy() {
      close();
      bar?.stop.abort();
    },
  };
}
