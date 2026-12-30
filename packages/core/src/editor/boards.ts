/** Working in a screen as in a design tool: what is drawn there is a plain surface, not a box of a flow chart. */
import { Color, sure, type ThingId } from '../brands';
import { holdsBox, type Box } from '../canvas/geometry';
import type { Scene } from '../draw/scene';
import type { Page, Thing } from '../model';
import { around, familyOf, type Family } from '../shapes/place';
import { rehomed } from './containers';
import type { Editor } from './editor';
import type { DrawnShape } from './editorState';
import { patched } from './edits';

/** A frame that cuts off what goes over its edge, which is what tells a screen from a container of a flow chart. */
export const isScreenLike = (thing: Thing): boolean =>
  thing.kind === 'shape' && thing.container && thing.clips === true;

/** Whether something lies in a screen, however deep. */
export const isIn = (family: Family, thing: Thing | undefined): boolean =>
  thing !== undefined && around(family, thing).some(isScreenLike);

/** Whether all that is chosen is in a screen, or is one. */
export function isOnBoards(editor: Editor): boolean {
  const { family } = editor.scene();
  const chosen = editor.chosen();
  return chosen.length > 0 && chosen.every((thing) => isScreenLike(thing) || isIn(family, thing));
}

/** Of what a drag went around in a screen, only the outer ones: a row with a picture and texts in it is one thing. */
export function outerOnly(family: Family, ids: readonly ThingId[]): ThingId[] {
  const all = new Set<string>(ids);
  return ids.filter((id) => {
    const thing = family.byId.get(id);
    const outer = thing === undefined ? [] : around(family, thing);
    return !outer.some((one) => all.has(one.id) && isIn(family, one));
  });
}

/** Whether a drag that begins on it chooses what is in it, rather than moving the screen away under it. */
export const hasGround = (family: Family, id: string): boolean => {
  const thing = family.byId.get(id);
  return (
    thing !== undefined &&
    isScreenLike(thing) &&
    !isIn(family, thing) &&
    (family.within.get(thing.id)?.length ?? 0) > 0
  );
};

const SURFACE = sure(Color, '#d9d9d9');
/** The look of what was just drawn with a tool, when that was in a screen. */
export function plainOn(page: Page, ids: readonly ThingId[], what: DrawnShape): Page {
  const family = familyOf(page.things);
  return patched(page, ids, (thing) => {
    if (thing.kind !== 'shape' || !isIn(family, thing)) return thing;
    // It begins where the press was, and gets longer to the right
    if (what === 'text') {
      const { box, textLook } = thing;
      return {
        ...thing,
        box: { ...box, x: box.x + box.width / 2 },
        textLook: { ...textLook, align: 'left' },
      };
    }
    const fill = what === 'frame' ? thing.look.fill : SURFACE;
    return { ...thing, look: { ...thing.look, fill, stroke: undefined } };
  });
}

/** The page where a new frame has in it what it was drawn around, of all that lies beside it. */
export function takingIn(scene: Scene, home: ThingId | undefined) {
  const beside = scene.order.flatMap((thing) => {
    const placed = scene.placed.get(thing.id);
    const isLoose = thing.kind === 'shape' && !thing.locked && thing.placed === undefined;
    const outer = scene.family.byId.get(thing.parent ?? '');
    const isBeside = home === undefined ? outer?.kind === 'layer' : outer?.id === home;
    return isLoose && isBeside && placed !== undefined ? [placed] : [];
  });
  return (page: Page, frame: ThingId, box: Box): Page => {
    const inside = beside.filter((placed) => holdsBox(box, placed.box));
    return inside.length === 0
      ? page
      : rehomed(
          page,
          inside.map(({ shape }) => shape.id),
          frame,
        );
  };
}
