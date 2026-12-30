/** Parts of catalogs in a drawing: a shape keeps where its part comes from, which story it is, and what was set there. */
import { datumOf, withDatum } from '../about';
import { NO_THING } from '../brands';
import type { Size } from '../canvas/view';
import { newShape } from '../file/fresh';
import { richOf, type Diagram, type Shape } from '../model';
import type { CatalogStory } from './read';
import { propsFrom, propsText, type Props } from './values';

/** The names of the data that hold it. The story is under `screen`, as every real screen is. */
const [STORY, CATALOG, PROPS] = ['screen', 'catalog', 'props'] as const;

export type FromCatalog = {
  /** The address of the catalog; `''` for a shape that names none, whose screen is of the page around the drawing. */
  readonly catalog: string;
  readonly story: string;
  /** What was set here; the others are as the story has them. */
  readonly props: Props;
};
export const propsTextOf = (shape: Shape): string | undefined => datumOf(shape, PROPS);
export const propsOf = (shape: Shape): Props => propsFrom(propsTextOf(shape));
export const catalogOf = (shape: Shape): string | undefined => datumOf(shape, CATALOG);
export function fromCatalog(shape: Shape): FromCatalog | undefined {
  const [catalog = '', story] = [catalogOf(shape), datumOf(shape, STORY)];
  return story === undefined ? undefined : { catalog, story, props: propsOf(shape) };
}
export const withStory = (shape: Shape, story: string): Shape => withDatum(shape, STORY, story);
export const withProps = (shape: Shape, props: Props): Shape =>
  withDatum(shape, PROPS, propsText(props));

/** The catalogs that the drawing has parts of, each once. */
export const catalogsIn = ({ pages }: Diagram): string[] => [
  ...new Set(
    pages.flatMap(({ things }) =>
      things.flatMap((thing) => (thing.kind === 'shape' ? (catalogOf(thing) ?? []) : [])),
    ),
  ),
];

/** Until the part says how large it is, which older catalogs do not. Whole pages begin larger than parts of one. */
const PART: Size = { width: 320, height: 160 };
const PAGE: Size = { width: 1024, height: 768 };
const PAGES = /^(?:pages?|screens?|views?|templates?|layouts?)\b/iu;

/** Whether nobody has given the box another size yet. */
export const hasStandardSize = ({ width, height }: Size): boolean =>
  [PART, PAGE].some((size) => size.width === width && size.height === height);

export type NewPart = {
  readonly catalog: string;
  readonly name: string;
  readonly group: string;
  readonly story: CatalogStory;
};
/** What a part of a catalog puts on the page. Its name stands there while the part itself is not shown, as in a picture. */
export function partShape({ catalog, name, group, story }: NewPart): Shape {
  const size = PAGES.test(group) ? PAGE : PART;
  const shape = newShape('rectangle', NO_THING, { x: 0, y: 0, ...size });
  return withDatum(
    withStory({ ...shape, text: richOf(name), look: { ...shape.look, dash: [4, 4] } }, story.id),
    CATALOG,
    // The catalog around the drawing may be at another address tomorrow
    catalog === '' ? undefined : catalog,
  );
}
