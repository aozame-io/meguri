/** A field over the name of a screen or a component on the drawing, in which it gets another one. */
import type { Commands } from './commands';
import { isComposing } from './composing';
import type { Editor } from './editor';
import { isByHand } from './waiting';

type Naming = {
  editor: Editor;
  commands: Commands;
  /** What the field is called, for a screen reader. */
  label: string;
};

/** Less would be too narrow for a new name. */
const LEAST = 120;

/** The name under the pointer, when there is one that can be changed. */
export function nameAt({ target, clientX, clientY }: MouseEvent): SVGElement | undefined {
  // The drawing holds the pointer from the press on, and is then the target itself
  const under =
    target instanceof Element
      ? [target.ownerDocument.elementFromPoint(clientX, clientY), target]
      : [];
  return under
    .map((one) => one?.closest<SVGElement>('[data-name]'))
    .find((found) => found !== null && found !== undefined);
}

export function rename(
  host: HTMLElement,
  on: SVGElement,
  { editor, commands, label }: Naming,
): void {
  const id = on.dataset['name'] ?? '';
  const thing = editor.scene().family.byId.get(id);
  if (thing?.kind !== 'shape') return;
  const before = thing.component?.name ?? thing.name ?? '';
  const field = host.ownerDocument.createElement('input');
  const [whole, own] = [host.getBoundingClientRect(), on.getBoundingClientRect()];
  field.className = 'meguri-field';
  field.type = 'text';
  field.value = before;
  field.setAttribute('aria-label', label);
  Object.assign(field.style, {
    left: `${String(own.left - whole.left - 4)}px`,
    top: `${String(own.top - whole.top - 5)}px`,
    width: `${String(Math.max(LEAST, own.width + 24))}px`,
    // Safari on a phone or a tablet zooms the page to a field with smaller letters
    font: `500 ${isByHand(host) ? '16px' : '12px'}/18px system-ui, sans-serif`,
  });
  const stop = new AbortController();
  const { signal } = stop;
  const close = (keeps: boolean): void => {
    if (signal.aborted) return;
    stop.abort();
    const hadFocus = field === host.ownerDocument.activeElement;
    const name = field.value.trim();
    field.remove();
    if (keeps && name !== '' && name !== before) commands.nameEntry(id, name);
    if (hadFocus) host.focus({ preventScroll: true });
  };
  field.addEventListener(
    'keydown',
    (event) => {
      // What is typed here is for the field, not for the drawing under it
      event.stopPropagation();
      if (isComposing(event) || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      event.preventDefault();
      close(event.key === 'Enter');
    },
    { signal },
  );
  field.addEventListener('blur', () => close(true), { signal });
  // The name moves away with the sheet
  host.addEventListener('wheel', () => close(true), { signal, capture: true, passive: true });
  host.append(field);
  field.focus();
  field.select();
}
