import type { Address, ThingId } from '../brands';
import type { Size } from '../canvas/view';
import { actionsOf } from '../file/actions';
/** Where a click on a thing leads: to another page of the drawing, or out of it. Or what it does on the page. */
import { targetOf, type Target } from '../file/address';
import type { Thing } from '../model';
import { around } from '../shapes/place';
import { isFor } from './acting';
import type { Editor } from './editor';
import { createPerforming } from './performing';

/** Opens the address beside the page that shows the drawing, which it then knows nothing of. */
export const visitFrom =
  ({ defaultView }: Document) =>
  (address: Address): void => {
    defaultView?.open(address, '_blank', 'noopener,noreferrer');
  };

/** What a press on a thing does in a drawing that is only looked at, before its link is asked. */
export type Lead = (id: string) => (() => void) | undefined;
/** Where one can be, unlike something to do. */
type Place = Exclude<Target, { actions: unknown }>;
type LinkOptions = {
  screen: () => Size;
  isCalm?: (() => boolean) | undefined;
  visit: (address: Address) => void;
  fit: () => void;
  /** What a link has just shown is to be seen. */
  bring: (ids: readonly ThingId[]) => void;
  lead?: Lead | undefined;
};

export function linkCommands(
  editor: Editor,
  { screen, visit, fit, bring, lead, isCalm = () => false }: LinkOptions,
) {
  const isPlace = (target: Target | undefined): target is Place =>
    target !== undefined &&
    ('address' in target ||
      ('page' in target && editor.diagram().pages.some(({ id }) => id === target.page)));
  const isThere = (target: Target | undefined): target is Target =>
    isPlace(target) ||
    (target !== undefined &&
      'actions' in target &&
      target.actions.some((one) =>
        one.does === 'open'
          ? isPlace(targetOf(one.link))
          : one.does === 'page'
            ? editor.diagram().pages.length > 1
            : isFor(editor.page(), one),
      ));
  const go = (target: Place): void => {
    if ('address' in target) visit(target.address);
    else {
      editor.showPage(target.page);
      fit();
    }
  };
  const performing = createPerforming(editor, {
    screen,
    bring,
    isCalm,
    open: (link) => {
      const to = targetOf(link);
      if (isPlace(to)) go(to);
    },
    turn: (by) => {
      const { pages } = editor.diagram();
      const at = pages.findIndex(({ id }) => id === editor.page().id);
      const next = pages.at((at + by) % pages.length);
      if (next !== undefined) go({ page: next.id });
    },
  });
  /** The target of the thing, or else of what it lies in. */
  const leadsTo = (id: string): Target | undefined => {
    const { family } = editor.scene();
    const thing = family.byId.get(id);
    if (thing === undefined) return undefined;
    return [thing, ...around(family, thing)]
      .map((one: Thing) => targetOf(one.link))
      .find((target) => isThere(target));
  };
  return {
    /** Begins what the page does by itself, in place of what a link still did. */
    playOpening(): void {
      performing.stop();
      const { opening } = editor.page();
      const actions = opening && opening.off !== true ? actionsOf(opening.link) : undefined;
      if (opening === undefined || actions === undefined) return;
      // Who wants no motion sees how it ends
      performing.start(actions, opening.once !== true && !isCalm());
    },
    /** Ends what a link still does. */
    endActions: performing.stop,
    hasLink: (id: string): boolean => lead?.(id) !== undefined || leadsTo(id) !== undefined,
    /** Goes where the link of the thing leads. `false` when it has none that may be opened. */
    follow: (id: string): boolean => {
      const led = lead?.(id);
      if (led !== undefined) {
        led();
        return true;
      }
      const target = leadsTo(id);
      if (target === undefined) return false;
      if ('actions' in target) performing.start(target.actions);
      else go(target);
      return true;
    },
  };
}
