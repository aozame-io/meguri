/** Cutting pictures: with the handles and the pointer on the drawing, and from the panel. */
import { add, middle, minus, turned, type Box, type Point } from '../canvas/geometry';
import type { Drag, Pressed } from '../canvas/gestures';
import { isHandle, resized, type Handle } from '../canvas/handles';
import type { Page } from '../model';
import { boxIn, cropFor, NO_CROP, soundCrop, wholeOf, type Fit } from '../picture';
import type { Placed } from '../shapes/place';
import type { Sides } from '../stack';
import { soundTone, type Tone } from '../tone';
import { sheetAt, type DragTools } from './drags';
import type { Editor } from './editor';
import { patched } from './edits';
import { thingAt } from './picking';
import { placedAt } from './sizes';

const ZERO: Point = { x: 0, y: 0 };

const only = (editor: Editor): Placed | undefined => {
  const [id, second] = editor.selection();
  const placed =
    id === undefined || second !== undefined ? undefined : editor.scene().placed.get(id);
  return placed?.shape.image === undefined ? undefined : placed;
};
/** The picture that is being cut now: as long as it is the only thing chosen. */
export function croppedIn(editor: Editor): Placed | undefined {
  const { cropping, fixed } = editor.state();
  const placed = cropping === undefined || fixed ? undefined : only(editor);
  return placed?.shape.id === cropping ? placed : undefined;
}

/** A box that was found beside the one of a turned shape, before the turn, as the box that it is after it. */
function afterTurn({ box, rotation }: Placed, flat: Box): Box {
  const center = middle(box);
  const { x, y } = add(center, turned(minus(middle(flat), center), ZERO, rotation));
  return { ...flat, x: x - flat.width / 2, y: y - flat.height / 2 };
}
/** The part of the whole picture that a box shows, while the picture stays where it is. */
function shows(page: Page, placed: Placed, flat: Box): Page {
  const { id, crop } = placed.shape;
  const next = cropFor(wholeOf(placed.box, crop), flat);
  return patched(placedAt(page, new Map([[id, afterTurn(placed, flat)]])), [id], (thing) =>
    thing.kind === 'shape' ? { ...thing, crop: next } : thing,
  );
}

const overlap = (a: Box, b: Box): Box => {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x,
    y,
    width: Math.max(1, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(1, Math.min(a.y + a.height, b.y + b.height) - y),
  };
};
const held = (part: number, most: number): number => Math.min(most, Math.max(0, part));
/** The page after an edge was pulled, or the picture was pushed along behind its frame. */
function after(page: Page, placed: Placed, handle: Handle | undefined, by: Point): Page {
  const { box, shape, rotation } = placed;
  const whole = wholeOf(box, shape.crop);
  const pulled = turned(by, ZERO, -rotation);
  if (handle !== undefined)
    return shows(page, placed, overlap(resized(box, handle, pulled), whole));
  const { left, right, top, bottom } = shape.crop ?? NO_CROP;
  const across = held(left - pulled.x / whole.width, left + right);
  const down = held(top - pulled.y / whole.height, top + bottom);
  const crop = {
    left: across,
    right: left + right - across,
    top: down,
    bottom: top + bottom - down,
  };
  return patched(page, [shape.id], (thing) =>
    thing.kind === 'shape' ? { ...thing, crop: soundCrop(crop) } : thing,
  );
}

/** What a press on the picture that is being cut begins. */
export function croppingAt({ editor }: DragTools, at: Pressed): Drag | undefined {
  const placed = croppedIn(editor);
  if (placed === undefined) return undefined;
  const name =
    at.target instanceof Element
      ? at.target.closest<SVGElement>('[data-handle]')?.dataset['handle']
      : undefined;
  const handle = name !== undefined && isHandle(name) ? name : undefined;
  if (handle === undefined && thingAt(at.target) !== placed.shape.id) return undefined;
  const page = editor.page();
  const start = sheetAt(editor, at);
  let last = page;
  return {
    move(to) {
      last = after(page, placed, handle, minus(sheetAt(editor, to), start));
      editor.draft(last);
    },
    end(_, hasMoved) {
      if (hasMoved) editor.edit(() => last);
    },
    cancel() {
      editor.draft(undefined);
    },
  };
}

export type CropCommands = ReturnType<typeof cropCommands>;
export function cropCommands(editor: Editor) {
  return {
    /** Whether one picture is chosen, which could be cut. */
    canCrop: (): boolean =>
      !editor.state().fixed && only(editor)?.shape.film === undefined && only(editor) !== undefined,
    cropped: (): Placed | undefined => croppedIn(editor),
    /** Lets the handles of the chosen picture cut it. */
    crop(): void {
      const placed = only(editor);
      if (placed !== undefined && !editor.state().fixed)
        editor.set({ cropping: placed.shape.id, shaping: undefined, piecing: undefined });
    },
    endCropping(): void {
      if (editor.state().cropping !== undefined) editor.set({ cropping: undefined });
    },
    /** Cuts off that much at some sides, as parts of the whole. What is left of the picture stays where it is. */
    cutOff(change: Partial<Sides>): void {
      const placed = only(editor);
      if (placed === undefined) return;
      const { crop = NO_CROP, id } = placed.shape;
      const flat = boxIn(wholeOf(placed.box, crop), soundCrop({ ...crop, ...change }));
      editor.edit((page) => shows(page, placed, flat), {
        group: `${id} crop ${Object.keys(change).join(' ')}`,
      });
    },
    /** How light and how colorful the chosen pictures are shown, or as they are. */
    tonePicture(change: Tone | undefined): void {
      editor.edit(
        (page) =>
          patched(page, editor.selection(), (thing) =>
            thing.kind === 'shape' && thing.image !== undefined
              ? { ...thing, tone: change && soundTone({ ...thing.tone, ...change }) }
              : thing,
          ),
        change === undefined ? {} : { group: `tone ${Object.keys(change).join(' ')}` },
      );
    },
    /** How the chosen pictures lie in their boxes. */
    fitPicture(fit: Fit | undefined): void {
      editor.edit((page) =>
        patched(page, editor.selection(), (thing) =>
          thing.kind === 'shape' && thing.image !== undefined ? { ...thing, fit } : thing,
        ),
      );
    },
  };
}

/** Escape and Enter are done with the cutting. */
export function croppingKey(editor: Editor, commands: CropCommands, event: KeyboardEvent): boolean {
  if (croppedIn(editor) === undefined || (event.key !== 'Escape' && event.key !== 'Enter'))
    return false;
  commands.endCropping();
  return true;
}
