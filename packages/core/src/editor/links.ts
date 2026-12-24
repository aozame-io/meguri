/** Where a click on a thing leads: to another page of the drawing, or out of it. Or what it does on the page. */
import { targetOf, type Target } from '../file/address';
import type { Thing } from '../model';
import { around } from '../shapes/place';
import { act, isFor } from './acting';
import type { Editor } from './editor';

/** Opens the address beside the page that shows the drawing, which it then knows nothing of. */
export const visitFrom =
  ({ defaultView }: Document) =>
  (address: string): void => {
    defaultView?.open(address, '_blank', 'noopener,noreferrer');
  };

/** What a press on a thing does in a drawing that is only looked at, before its link is asked. */
export type Lead = (id: string) => (() => void) | undefined;
/** Where one can be, unlike something to do. */
type Place = Exclude<Target, { actions: unknown }>;
type LinkOptions = {
  visit: (address: string) => void;
  fit: () => void;
  /** What a link has just shown is to be seen. */
  bring: (ids: readonly string[]) => void;
  lead: Lead | undefined;
};

export function linkCommands(editor: Editor, { visit, fit, bring, lead }: LinkOptions) {
  const isPlace = (target: Target | undefined): target is Place =>
    target !== undefined &&
    ('address' in target ||
      ('page' in target && editor.diagram().pages.some(({ id }) => id === target.page)));
  const isThere = (target: Target | undefined): target is Target =>
    isPlace(target) ||
    (target !== undefined &&
      'actions' in target &&
      target.actions.some((one) =>
        one.does === 'open' ? isPlace(targetOf(one.link)) : isFor(editor.page(), one),
      ));
  const go = (target: Place): void => {
    if ('address' in target) visit(target.address);
    else {
      editor.showPage(target.page);
      fit();
    }
  };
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
      if ('actions' in target)
        bring(
          act(editor, target.actions, (link) => {
            const to = targetOf(link);
            if (isPlace(to)) go(to);
          }),
        );
      else go(target);
      return true;
    },
  };
}
