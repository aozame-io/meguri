import { blendedIn } from './blending';
/**
 * The field that waits for the first letter. An input method for Japanese or Chinese only works in a field, so one has
 * to be there before the first key: it lies unseen in the drawing and has the focus while one thing is chosen. The keys of
 * the drawing go on to the drawing.
 */
import { croppedIn } from './cropping';
import type { Editor } from './editor';
import { piecedIn } from './pieces';
import { shapedIn } from './shaping';

export const WAITING = 'meguri-waiting';

/** Whether the keyboard is at the drawing: at itself, or at the field that waits in it. */
export function hasKeys(host: HTMLElement): boolean {
  const { activeElement } = host.ownerDocument;
  return (
    activeElement === host ||
    (activeElement?.parentElement === host && activeElement.classList.contains(WAITING))
  );
}

/** A field that gets the focus opens the keyboard of a phone, which would cover half of the drawing. */
export const isByHand = (host: HTMLElement): boolean =>
  host.ownerDocument.defaultView?.matchMedia('(pointer: coarse)').matches === true;

/**
 * The thing whose text the next letter would begin. No keyboard may come up on the glass for that, and none does
 * `byKeys`, where there are real ones.
 */
export function waitingFor(
  host: HTMLElement,
  editor: Editor,
  isBusy: boolean,
  { touch, byKeys }: { touch: boolean; byKeys: boolean },
): string | undefined {
  const { fixed, tool, typing } = editor.state();
  const [thing, ...others] = editor.chosen();
  if (
    isBusy ||
    fixed ||
    (tool !== 'select' && tool !== 'scale') ||
    typing !== undefined ||
    others.length > 0
  )
    return undefined;
  if (thing === undefined || thing.kind === 'layer') return undefined;
  if (thing.kind === 'shape' && thing.shape === 'group') return undefined;
  const isIn = shapedIn(editor) ?? piecedIn(editor) ?? croppedIn(editor) ?? blendedIn(editor);
  if (isIn !== undefined) return undefined;
  return hasKeys(host) && (byKeys || !(touch || isByHand(host))) ? thing.id : undefined;
}
