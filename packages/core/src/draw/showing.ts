/** Shapes that show another page of the same drawing. What makes their pictures is in `shown.ts`. */
import type { PageId } from '../brands';
import type { Diagram, Page, Shape, Thing } from '../model';

export type Showing = Shape & { readonly shows: PageId };
export const isShowing = (thing: Thing): thing is Showing =>
  thing.kind === 'shape' && thing.shows !== undefined;
export const hasShowing = ({ things }: Page): boolean => things.some(isShowing);

/** The pages that are no slides and are shown on one. Whoever gets the talk has seen them there already. */
export function pagesOnSlides({ pages }: Diagram): ReadonlySet<PageId> {
  const shown = new Set(
    pages.flatMap(({ slide, things }) =>
      slide === undefined ? [] : things.filter(isShowing).map(({ shows }) => shows),
    ),
  );
  return new Set(
    pages.flatMap(({ id, slide }) => (slide === undefined && shown.has(id) ? [id] : [])),
  );
}

/** The drawing as a file has it that is read by us: the pictures of its pages are made again. */
export const withoutShown = (diagram: Diagram): Diagram =>
  diagram.pages.some(hasShowing)
    ? {
        ...diagram,
        pages: diagram.pages.map((page) => ({
          ...page,
          things: page.things.map((thing) =>
            isShowing(thing) && diagram.pages.some(({ id }) => id === thing.shows)
              ? { ...thing, image: undefined }
              : thing,
          ),
        })),
      }
    : diagram;
