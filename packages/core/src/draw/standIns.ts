/** What a picture shows of a real screen, which only a page can show: a picture of it, or else what is set for it in words. */
import { fromCatalog } from '../catalog/placed';
import type { Page, Shape } from '../model';

/** Pictures of real screens as `data:` addresses, by the ids of their shapes. */
export type ScreenPictures = ReadonlyMap<string, string>;

const [MOST_PROPS, MOST_LETTERS] = [5, 40];
const short = (text: string): string => {
  const line = text.replaceAll(/\s+/gu, ' ');
  return line.length > MOST_LETTERS ? `${line.slice(0, MOST_LETTERS)}…` : line;
};
/** Whether the words are where the screen lies. Those beside the shape stay, and lines go around them. */
const isUnder = ({ textLook: { beside } }: Shape): boolean => beside.x === 0 && beside.y === 0;
/** The name of the part is its text already. */
function described(shape: Shape): Shape {
  const props = Object.entries(fromCatalog(shape)?.props ?? {});
  if (props.length === 0 || !isUnder(shape)) return shape;
  const lines = [
    ...props.slice(0, MOST_PROPS).map(([name, value]) => `${name}: ${short(String(value))}`),
    ...(props.length > MOST_PROPS ? ['…'] : []),
  ];
  return { ...shape, text: [...shape.text, { text: `\n${lines.join('\n')}` }] };
}

export function withStandIns(page: Page, pictures: ScreenPictures | undefined): Page {
  const things = page.things.map((thing) => {
    if (thing.kind !== 'shape') return thing;
    const image = pictures?.get(thing.id);
    if (image === undefined) return described(thing);
    const { crop: _, small: __, ...rest } = thing;
    return { ...rest, image, fit: 'stretch' as const, text: isUnder(thing) ? [] : thing.text };
  });
  return things.every((thing, i) => thing === page.things[i]) ? page : { ...page, things };
}
