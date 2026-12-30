/** The styles that the values of the CSS of a thing go by. */
import type { Line, Shape } from '../model';
import { stylesFor, type StyledPart } from '../style';
import type { Around } from './css';
import type { Rule } from './placeRules';

/** The name of the style that something goes by. */
type Named = (what: StyledPart) => string | undefined;
export type Words = {
  /** What is noted beside a value. */
  readonly named: Named;
  /** A value as it is written. */
  readonly as: (what: StyledPart, value: string) => string;
};
/** What can be a value by itself. The others are parts of a longer one, or many at once. */
const REFERRED: ReadonlySet<StyledPart> = new Set([
  'fill',
  'stroke',
  'color',
  'gap',
  'radius',
  'width',
  'height',
]);
export const wordsOf = ({ styled }: Shape | Line, { styles, refer }: Around): Words => ({
  named(what) {
    const id = refer !== undefined && REFERRED.has(what) ? undefined : styled?.[what];
    if (id === undefined) return undefined;
    return stylesFor(styles, what).find((style) => style.id === id)?.name;
  },
  as(what, value) {
    const id = styled?.[what];
    return id === undefined || refer === undefined ? value : refer(id, value);
  },
});

/** Those of the size and of how much is seen, with the style that they go by. */
const WITH_STYLE = ['width', 'height', 'opacity'] as const;
export const naming =
  ({ named, as }: Words) =>
  (rule: Rule): Rule => {
    const [name, value] = rule;
    const part = WITH_STYLE.find((one) => one === name);
    if (part === undefined || value === undefined) return rule;
    return [name, part === 'opacity' ? value : as(part, value), named(part)];
  };
