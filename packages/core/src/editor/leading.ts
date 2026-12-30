/** Where a press on a shape leads while the screens are tried, for choosing it by name instead of drawing the line. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import { newLine, routeFor } from '../file/fresh';
import { endAt, type Line } from '../model';
import { isOneScreen, isWholeScreen, nameOf } from '../play/moves';
import type { Editor } from './editor';
import { inserted, patched, removed } from './edits';
import { withPassage } from './passageFor';
import { likeStandardLine } from './standard';

/** The line that a press goes along: one to another screen that waits for nothing else. */
function lineFrom({ order, lines }: Scene, id: string): Line | undefined {
  const found = order.map((thing) => lines.get(thing.id)?.line);
  return found.find(
    (line) => line?.from.thing === id && line.to.thing !== undefined && line.trigger === undefined,
  );
}

export type Screen = { readonly id: ThingId; readonly name: string };
/** The screens that a press on something can lead to: all but its own. */
export const screensFrom = (scene: Scene, id: ThingId): Screen[] =>
  scene.order.flatMap((thing) =>
    thing.kind === 'shape' && isWholeScreen(scene, thing.id) && !isOneScreen(scene, thing.id, id)
      ? [{ id: thing.id, name: nameOf(scene, thing.id) }]
      : [],
  );
/** The videos on the same screen as something. One without a name goes by its number there. */
export const filmsFrom = (scene: Scene, id: ThingId): Screen[] =>
  scene.order
    .filter(
      (thing) =>
        thing.kind === 'shape' && thing.film !== undefined && isOneScreen(scene, thing.id, id),
    )
    .map(({ id: film }, i) => ({ id: film, name: nameOf(scene, film) || String(i + 1) }));
/** The one that it leads to now. */
export const leadsTo = (scene: Scene, id: ThingId): string | undefined => {
  const to = lineFrom(scene, id)?.to.thing;
  return screensFrom(scene, id).find(
    (screen) => to !== undefined && isOneScreen(scene, screen.id, to),
  )?.id;
};

/** Leads to another screen, or with nothing to none. The line is the same one that can be drawn by hand. */
export function leadTo(editor: Editor, id: ThingId, to: ThingId | undefined): void {
  const scene = editor.scene();
  const line = lineFrom(scene, id);
  if (to === undefined) {
    if (line !== undefined) editor.edit((page) => removed(page, [line.id]));
    return;
  }
  if (line !== undefined) {
    const next = { ...line, to: endAt(to), via: [] };
    editor.edit((page) => patched(page, [line.id], () => next));
    return;
  }
  const fresh = newLine(editor.layer(), endAt(id), endAt(to), routeFor(editor.diagram()));
  const made = withPassage(scene, likeStandardLine(editor, fresh));
  editor.edit((page) => inserted(page, [made]));
}
