/** What the tests of the editor share: an editor on the page, and a pointer and keys to use it with. */
import { flush, waitFor } from '../../../tests/dom';
import { all, draw, one } from '../../../tests/stage';
import { plain, type Diagram, type Shape, type Thing } from '../../core/src/model';
import { DiagramEditor } from '../src/diagramEditor';
import type { DiagramEditorProps } from '../src/diagramEditorProps';

export { clear } from '../../../tests/stage';

type Mods = { shiftKey?: boolean; ctrlKey?: boolean; altKey?: boolean; pointerType?: string };
export type Opened = {
  /** The drawing after the last edit. */
  now: () => Diagram;
  /** How many edits there were. */
  edits: () => number;
};

export const canvas = (): HTMLElement => one('[role="application"]');
/** What a screen reader is told; the search has a line of its own before it. */
export const said = (): string => all('[role="status"]').at(-1)?.textContent ?? '';

/** A window of 800 × 600 or another width, which happy-dom does not lay out by itself. */
export async function open(props: Partial<DiagramEditorProps> = {}, width = 800): Promise<Opened> {
  const seen: Diagram[] = [];
  // Before the editor reads them: it fits the drawing into its window as it appears
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { value: 600, configurable: true });
  HTMLElement.prototype.getBoundingClientRect = () => new DOMRect(0, 0, width, 600);
  HTMLElement.prototype.setPointerCapture = () => undefined;
  // Nothing is laid out here: a test that lets go of something over a thing says which
  document.elementsFromPoint = () => [];
  draw(DiagramEditor, {
    label: 'Test',
    locale: 'en',
    onChange(diagram: Diagram) {
      seen.push(diagram);
    },
    ...props,
  });
  // The drawing comes with an effect and a frame, and the buttons for it after them
  await waitFor(() => all('g[transform^="scale"]').length > 0);
  await flush();
  const first = props.diagram ?? props.defaultDiagram;
  return {
    now() {
      const diagram = seen.at(-1) ?? first;
      if (diagram === undefined) throw new Error('no drawing yet');
      return diagram;
    },
    edits: () => seen.length,
  };
}

/** The place on the screen of a point of the sheet, by the view the drawing is in. */
export function onScreen(x: number, y: number): [number, number] {
  const moved = one('g[transform^="scale"]').getAttribute('transform') ?? '';
  const [scale = 1, left = 0, top = 0] = Array.from(
    moved.matchAll(/-?[\d.]+(?:e-?\d+)?/gu),
    Number,
  );
  return [(x + left) * scale, (y + top) * scale];
}

/** A color of the drawing as it is on white paper: on the screen each has one for dark paper beside it. */
export const inked = (of: Element | null | undefined, name: 'fill' | 'stroke'): string | null =>
  of?.getAttribute(name)?.replace(/^light-dark\((?<light>.*), [^,]*\)$/u, '$<light>') ?? null;

/** The element a pointer at a thing, or at a handle, is over. */
export const thing = (id: string): Element => one(`[data-thing="${id}"]`);

function send(name: string, target: Element, at: [number, number], mods: Mods = {}): void {
  const [clientX, clientY] = at;
  target.dispatchEvent(
    new PointerEvent(name, {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      pointerId: 1,
      isPrimary: true,
      button: 0,
      pointerType: 'mouse',
      ...mods,
    }),
  );
}

/** Presses on `target`, goes through the points of the sheet, and lets go. */
export async function drag(
  target: Element,
  path: readonly (readonly [number, number])[],
  mods: Mods = {},
): Promise<void> {
  const places = path.map(([x, y]) => onScreen(x, y));
  const [first = [0, 0], ...rest] = places;
  send('pointerdown', target, first, mods);
  rest.forEach((place) => {
    send('pointermove', canvas(), place, mods);
  });
  send('pointerup', canvas(), places.at(-1) ?? first, mods);
  await flush();
}
export const press = (target: Element, x: number, y: number, mods: Mods = {}): Promise<void> =>
  drag(target, [[x, y]], mods);
export const pointer = send;

/** Presses a key on what has the focus. `true` when the editor took it. */
export async function key(name: string, mods: KeyboardEventInit = {}): Promise<boolean> {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...mods,
  });
  (document.activeElement ?? document.body).dispatchEvent(event);
  await flush();
  return event.defaultPrevented;
}
export async function type(text: string): Promise<void> {
  const field = one('[role="application"] [role="textbox"]');
  field.textContent = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
}
/** What an item of a menu is called, without the shortcut beside it. */
export const titleOf = (el: Element): string =>
  Array.from(el.childNodes, (one_) => (one_.nodeName === 'KBD' ? '' : one_.textContent))
    .join('')
    .trim();

const buttonsOf = (name: string): HTMLElement[] =>
  all('button, summary').filter(
    (one_) => one_.getAttribute('aria-label') === name || titleOf(one_) === name,
  );
/** What is in a kind of shapes is only made when that is opened. */
async function openKinds(): Promise<void> {
  // The kinds that few need are in a fold of their own, and are only made when that is opened
  await unfoldKinds();
  await unfoldKinds();
}
async function unfoldKinds(): Promise<void> {
  all('aside[aria-label="Shapes"] details:not([open])').forEach((kind) => {
    kind.toggleAttribute('open', true);
    kind.dispatchEvent(new Event('toggle'));
  });
  await flush();
}
export async function click(name: string): Promise<void> {
  if (buttonsOf(name).length === 0) await openKinds();
  const buttons = buttonsOf(name);
  // A thing on the page can have the name of a button: that is in the list of what is there
  const button = buttons.find((one_) => one_.closest('[role="treeitem"]') === null) ?? buttons[0];
  if (button === undefined) throw new Error(`no button ${name}`);
  button.click();
  await flush();
}
/** Presses a tool of the bar, or its item in “More tools” where it has no button. */
export async function tool(name: string): Promise<void> {
  if (buttonsOf(name).length === 0) await click('More tools');
  await click(name);
}

/** Chooses files in the window that the last press has opened. */
export async function give(files: readonly File[]): Promise<void> {
  const field = document.querySelector('body > input[type="file"]');
  if (field === null) throw new Error('nothing asks for files');
  Object.defineProperty(field, 'files', { value: files, configurable: true });
  field.dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
}

export const thingsOf = (diagram: Diagram, page = 0): readonly Thing[] =>
  (diagram.pages[page]?.things ?? []).filter((one_) => one_.kind !== 'layer');
export function shape(diagram: Diagram, id: string): Shape {
  const found = thingsOf(diagram).find((one_) => one_.id === id);
  if (found?.kind !== 'shape') throw new Error(`no shape ${id}`);
  return found;
}
export const textsOf = (diagram: Diagram): string[] =>
  thingsOf(diagram).map((one_) => plain(one_.text));
