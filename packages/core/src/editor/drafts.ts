/**
 * Screens that are only a name yet: a box with the name in it. What is typed on an empty screen is its name, and as soon
 * as something comes into the screen, the name goes above it.
 */
import type { ThingId } from '../brands';
import type { Page, Shape, TextLook, Thing } from '../model';
import type { Family } from '../shapes/place';
import type { Commands } from './commands';
import type { Editor } from './editor';
import { mindOf } from './minds';
import { AWAY } from './sideArrows';

/** Large enough to be read where the whole page is seen, on a phone screen as on a small box. */
export const nameSize = (width: number): number =>
  Math.min(48, Math.max(16, Math.round(width / 12)));

const isScreen = (thing: Thing): thing is Shape =>
  thing.kind === 'shape' && thing.container && thing.clips === true;
/** One whose text stands in the middle of it. */
const isNamedInside = (thing: Thing): thing is Shape =>
  isScreen(thing) &&
  thing.text.length > 0 &&
  thing.textLook.beside.x === 0 &&
  thing.textLook.beside.y === 0;

const ABOVE: Partial<TextLook> = { beside: { x: 0, y: -1 }, align: 'left', valign: 'bottom' };
export const namedAbove = (screen: Shape): Shape => ({
  ...screen,
  textLook: { ...screen.textLook, ...ABOVE },
});
/** The next screen, with nothing on it and no name. */
export const emptyScreen = (from: Shape): Shape => ({
  ...from,
  name: undefined,
  text: [],
  deeds: undefined,
  starts: undefined,
  scrolls: undefined,
  image: undefined,
  textLook: {
    ...from.textLook,
    beside: { x: 0, y: 0 },
    align: 'center',
    valign: 'middle',
    size: nameSize(from.box.width),
    bold: true,
  },
});
export const isDraft = (thing: Shape): boolean =>
  isScreen(thing) && thing.section !== true && thing.shape === 'rectangle';

/** Whether the text of it is the name of an empty screen, which has one row. */
function isOnlyName({ byId, within }: Family, id: string): boolean {
  const thing = byId.get(id);
  return thing?.kind === 'shape' && isDraft(thing) && (within.get(id)?.length ?? 0) === 0;
}

/** The empty screen that was given its name with Enter, until the next key. */
const named = new WeakMap<Editor, ThingId>();
/** Whether Tab comes right after the name of an empty screen, though Enter was pressed in between: it goes on to the next one then. */
export function isJustNamed(editor: Editor, { key, shiftKey }: KeyboardEvent): boolean {
  const id = named.get(editor);
  named.delete(editor);
  const [only, second] = editor.selection();
  return key === 'Tab' && !shiftKey && only !== undefined && only === id && second === undefined;
}

/** Whether a key ends the typing. Enter does so in the name of an empty screen, and is a new line elsewhere. */
export function endsTyping(
  editor: Editor,
  id: ThingId,
  { key, shiftKey, ctrlKey, metaKey }: KeyboardEvent,
): boolean {
  if (key !== 'Enter') return key === 'Escape';
  if (ctrlKey || metaKey) return true;
  if (shiftKey) return false;
  // One after the other, without a hand on the mouse
  if (mindOf(editor.page(), id) !== undefined) return true;
  if (!isOnlyName(editor.scene().family, id)) return false;
  named.set(editor, id);
  return true;
}
/** What the field does with the page around it. */
export const aroundTyping = (editor: Editor, commands: Commands) => ({
  grown: (): void => commands.show(2 * AWAY),
  drop: (id: ThingId): boolean => commands.dropEmpty(id),
  /** Where Tab goes on from a text: from the name of a screen to the next screen, and in a mind map to a new branch. */
  next(id: string, by: 1 | -1): void {
    if (mindOf(editor.page(), id) !== undefined) {
      if (by === 1) commands.branchOut('child', editor.selection()[0]);
      else commands.chooseTrunk();
    } else if (by === 1 && isOnlyName(editor.scene().family, id)) commands.addChild();
    else commands.typeNext(id, by);
  },
});

/** What has something in it. */
const filled = (page: Page): Set<string | undefined> =>
  new Set(page.things.flatMap(({ parent }) => parent ?? []));

/** The page after an edit, with the names of such screens where they belong. */
export function draftsNamed(before: Page, after: Page): Page {
  if (before === after || !after.things.some(isNamedInside)) return after;
  const old = new Map(before.things.map((thing) => [thing.id, thing]));
  const [was, is] = [filled(before), filled(after)];
  const things = after.things.map((thing) => {
    const last = old.get(thing.id);
    if (last?.kind !== 'shape' || !isNamedInside(thing) || was.has(thing.id)) return thing;
    if (is.has(thing.id)) {
      if (thing.name !== undefined) return thing;
      return namedAbove(thing);
    }
    if (thing.name === undefined || last.text === thing.text) return thing;
    return { ...thing, name: undefined };
  });
  return things.some((thing, i) => thing !== after.things[i]) ? { ...after, things } : after;
}
