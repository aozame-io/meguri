/** The field in which the text of a thing is typed, over the place where it stands. */
import type { ThingId } from '../brands';
import { toScreen } from '../canvas/view';
import { roomIn, shrunk } from '../draw/textRoom';
import { quoted } from '../fontFile';
import { plain, type RichText, type TextLook, type Thing } from '../model';
import { settledLetters, type Letters, type LetterSign } from '../runs';
import { familyOf, isOnLine } from '../shapes/place';
import { axesRule, formsRule, isVertical } from '../textFlow';
import { isComposing } from './composing';
import { withRoom } from './diamonds';
import { endsTyping } from './drafts';
import type { Editor } from './editor';
import { removed, withText, withTextLook } from './edits';
import { alignRule, caseRule } from './flowRules';
import { createLetterField } from './letterField';
import type { LetterField } from './letterFieldTypes';
import { firstWriting } from './lineTexts';
import { placeOf, putBeside, topOf } from './typingPlace';
import { hasKeys, isByHand, WAITING } from './waiting';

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
/**
 * Safari on a phone or a tablet zooms the page to a field with letters smaller than this. So the field has them this large
 * there, and is drawn smaller.
 */
const UNZOOMED = 16;
export type TypingOptions = {
  className: string | undefined;
  /** The thing whose text the next letter begins. */
  waitsFor?: () => string | undefined;
  label: () => string;
  /** The field is gone: the keyboard goes back to the drawing. */
  done: () => void;
  /** Tab was pressed: where the typing goes on, when there is such a place. */
  next?: ((id: string, by: 1 | -1) => void) | undefined;
  /** Whether all letters look the same. */
  isPlain?: () => boolean;
};

export function createTyping(host: HTMLElement, editor: Editor, options: TypingOptions): Typing {
  let open: { id: ThingId; field: LetterField; before: RichText; isWaiting: boolean } | undefined;
  /** What the drawing had before a field waited in it. */
  let tabIndex: number | undefined;
  /** The way back with Shift and Tab would end at the drawing, and so here again. */
  const skip = (): void => {
    tabIndex ??= host.tabIndex;
    host.tabIndex = -1;
  };
  const wait = (field: LetterField): void => {
    if (field.element !== sheet.activeElement) field.focus();
    skip();
  };
  const reachAgain = (): void => {
    if (tabIndex !== undefined) host.tabIndex = tabIndex;
    tabIndex = undefined;
  };
  let bar: { element: HTMLElement; stop: AbortController } | undefined;
  const sheet = host.ownerDocument;

  const place = (): void => {
    if (open === undefined || open.isWaiting) return;
    const { element } = open.field;
    const thing = editor.page().things.find((one) => one.id === open?.id);
    const found = thing === undefined ? undefined : placeOf(editor, thing);
    if (found === undefined) return;
    const { view } = editor.state();
    const { box } = found;
    const { look } = shrunk(
      { text: open.field.text(), look: found.look },
      roomIn(found.look, box),
      editor.measure,
    );
    const corner = toScreen(view, box);
    const size = Math.max(10, look.size * view.scale);
    const grown = isByHand(host) ? Math.max(1, UNZOOMED / size) : 1;
    Object.assign(element.style, {
      width: `${String(box.width * view.scale * grown)}px`,
      fontSize: `${String(size * grown)}px`,
      fontFamily: quoted(look.family),
      fontWeight: look.bold ? 'bold' : String(look.weight ?? 'normal'),
      fontStyle: look.italic ? 'italic' : 'normal',
      textAlign: isVertical(look) ? look.align : alignRule(look),
      textTransform: caseRule(look.letterCase) ?? 'none',
      lineHeight: String(look.lineHeight),
      letterSpacing: `${String(look.letterSpacing * view.scale * grown)}px`,
      textIndent: `${String((look.firstIndent ?? 0) / look.size)}em`,
      textWrap: look.evened === true ? 'balance' : '',
      fontFeatureSettings: formsRule(look) ?? '',
      fontVariationSettings: axesRule(look) ?? '',
      height: '0px',
      transformOrigin: '0 0',
      transform: grown === 1 ? '' : `scale(${String(1 / grown)})`,
    });
    // As high as what is typed, around the same middle as the text it stands for
    const high = Math.max(element.scrollHeight / grown, size * look.lineHeight + 6);
    const spare = box.height * view.scale - high;
    const down = { top: 0, middle: spare / 2, bottom: spare }[look.valign];
    Object.assign(element.style, {
      height: `${String(high * grown)}px`,
      left: `${String(corner.x)}px`,
      top: `${String(corner.y + down)}px`,
    });
    if (bar !== undefined) putBeside(bar.element, element, host, topOf(editor, open.id));
  };
  /** Takes a field away that was only waiting. The focus is somewhere else by then, so that the drawing does not lose it. */
  const leave = (last: typeof open): void => {
    if (last?.isWaiting !== true) return;
    if (last.field.element === sheet.activeElement) options.done();
    last.field.destroy();
    if (open?.isWaiting !== true) reachAgain();
  };
  const close = (): void => {
    if (open?.isWaiting !== false) return;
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
      thing.slot === undefined &&
      (thing.shape === 'text' || isOnLine(familyOf(editor.page().things), thing));
    const step = before.length === 0 ? { group: firstWriting(id) } : {};
    if (isGone) editor.edit((page) => removed(page, [id]), step);
    else if (thing !== undefined && JSON.stringify(text) !== JSON.stringify(before))
      editor.edit((page) => {
        if (thing.kind === 'layer') return page;
        const settled = settledLetters(text, thing.textLook);
        const next = withTextLook(withText(page, id, settled.text), [id], settled.look);
        return withRoom(next, [id], editor.measure);
      }, step);
    if (hadFocus) options.done();
  };
  /** The field that waited is seen from now on. It stays the same one: an input method may be at work in it already. */
  const show = (): void => {
    if (open === undefined) return;
    const { element } = open.field;
    open.isWaiting = false;
    open.field.show();
    reachAgain();
    element.setAttribute('aria-label', options.label());
    element.className = options.className ?? '';
    place();
    choose();
  };
  const keys = (event: KeyboardEvent): void => {
    if (open?.isWaiting === true) return;
    // Everything that is typed here is for the field, not for the drawing under it
    event.stopPropagation();
    // Enter and Escape of an input method choose or drop its suggestion
    if (isComposing(event) || open === undefined) return;
    const [{ field, id }, { key }] = [open, event];
    const isShortcut = event.ctrlKey || event.metaKey;
    const sign = KEYS[event.shiftKey ? key.toUpperCase() : key.toLowerCase()];
    if (isShortcut && !event.altKey && sign !== undefined) {
      if (options.isPlain?.() !== true) field.toggle(sign);
    } else if (isShortcut && key.toLowerCase() === 'z') field.step(event.shiftKey ? 1 : -1);
    else if (isShortcut && key.toLowerCase() === 'y') field.step(1);
    else if (event.altKey && key === 'F10') bar?.element.querySelector('button')?.focus();
    else if (key === 'Backspace' && !isShortcut && !event.altKey && field.unlist()) {
      // The line has no sign any more
    } else if (key === 'Tab' && field.indent(event.shiftKey ? -1 : 1)) {
      // Further in, or out
    } else if (key === 'Tab') {
      close();
      options.next?.(id, event.shiftKey ? -1 : 1);
    } else if (endsTyping(editor, id, event)) close();
    else return;
    event.preventDefault();
  };
  const isHere = (target: EventTarget | null): boolean =>
    target instanceof Node &&
    (bar?.element.contains(target) === true || open?.field.element.contains(target) === true);
  const left = ({ relatedTarget }: FocusEvent): void => {
    if (isHere(relatedTarget)) return;
    // A waiting field stays: a menu or a window that opens now gives the focus back to it
    if (open?.isWaiting !== true) close();
    // A screen in the drawing is used now, and gives nothing back
    else if (relatedTarget instanceof Node && host.contains(relatedTarget)) {
      const last = open;
      open = undefined;
      leave(last);
    } else reachAgain();
  };
  const choose = (): void => {
    if (open?.isWaiting === true) return;
    const letters = open?.field.seen();
    if (JSON.stringify(letters) !== JSON.stringify(editor.state().letters)) editor.set({ letters });
  };
  const begin = (
    { id, text: before }: Pick<Thing, 'id' | 'text'>,
    look: TextLook,
    isWaiting: boolean,
  ): void => {
    const own = { id, before, isWaiting };
    const field = createLetterField({
      page: sheet,
      text: before,
      look,
      onInput: place,
      onChoose: choose,
      isWaiting: () => own.isWaiting,
      onFirst: () => editor.set({ typing: id }),
    });
    const { element } = field;
    element.className = isWaiting ? WAITING : (options.className ?? '');
    element.tabIndex = -1;
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-multiline', 'true');
    const label = options.label();
    element.setAttribute('aria-label', isWaiting ? `${label}: ${plain(before)}` : label);
    element.addEventListener('keydown', keys);
    element.addEventListener('blur', left);
    host.append(element);
    open = Object.assign(own, { field });
    place();
    field.focus();
    choose();
    if (isWaiting) skip();
  };

  return {
    draw() {
      const { typing } = editor.state();
      const waited = typing === undefined ? options.waitsFor?.() : undefined;
      const wanted = editor.page().things.find((one) => one.id === (typing ?? waited));
      const last = open;
      if (last?.isWaiting === true) {
        if (typing === undefined && !hasKeys(host)) return;
        if (wanted?.id === last.id && wanted.text === last.before) {
          if (typing === undefined) wait(last.field);
          else show();
          return;
        }
        open = undefined;
      } else if (open !== undefined && typing !== open.id) {
        // Undone or taken away from under the field: what was typed goes with it
        const { field } = open;
        open = undefined;
        field.destroy();
      }
      const look = wanted === undefined ? undefined : placeOf(editor, wanted)?.look;
      if (open === undefined && wanted !== undefined && look !== undefined)
        begin(wanted, look, typing === undefined);
      else place();
      leave(last);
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
      const last = open;
      open = undefined;
      leave(last);
      bar?.stop.abort();
    },
  };
}
