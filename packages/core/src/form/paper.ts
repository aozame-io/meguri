/** The shape that the fields of a form lie on, one below the other. It is told by its data, so it stays one in every file. */
import { datumOf, withDatum } from '../about';
import type { Page, Shape, Thing } from '../model';
import { familyOf, type Family } from '../shapes/place';

/** No name that somebody who draws gives to data of their own. */
const FORM = 'meguri-form';
export const isForm = (thing: Thing | undefined): thing is Shape =>
  thing?.kind === 'shape' && datumOf(thing, FORM) !== undefined;
export const asForm = (shape: Shape): Shape => withDatum(shape, FORM, '1');
/** Whether it lies in a form, which gives it its place and its size. */
export const isInForm = ({ byId }: Family, { parent }: Thing): boolean =>
  isForm(byId.get(parent ?? ''));
/** The page with each field as wide as its columns, wherever it came from. */
export function filled(page: Page): Page {
  const family = familyOf(page.things);
  const narrow = page.things.filter(
    (thing): thing is Shape =>
      thing.kind === 'shape' && thing.sizing?.width !== 'fill' && isInForm(family, thing),
  );
  if (narrow.length === 0) return page;
  const wide = new Map<Thing, Shape>(
    narrow.map((shape) => [
      shape,
      { ...shape, rotation: 0, sizing: { ...shape.sizing, width: 'fill' } },
    ]),
  );
  return { ...page, things: page.things.map((thing) => wide.get(thing) ?? thing) };
}
export const formIn = ({ things }: Page): Shape | undefined => things.find(isForm);

/** The page with its form divided into so many columns. A field that went over more goes over all of them. */
export const withFormColumns = (page: Page, columns: number): Page => {
  const paper = formIn(page);
  const { stack } = paper ?? {};
  return stack === undefined || stack.columns === columns
    ? page
    : {
        ...page,
        things: page.things.map((thing) =>
          thing === paper ? { ...paper, stack: { ...stack, columns } } : thing,
        ),
      };
};
