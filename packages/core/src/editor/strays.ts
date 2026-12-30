import type { ThingId } from '../brands';
/** Colors that go by no style, though a style has nearly the same one. */
import { labOf, linear, partsIn } from '../draw/dark';
import { allStyles } from '../kit';
import type { Page, Thing } from '../model';
import { modesOn } from '../modes';
import type { ColorStyle } from '../style';
import type { Editor } from './editor';
import { colorOf } from './restyling';

const PARTS = ['fill', 'stroke', 'color'] as const;
type ColorPart = (typeof PARTS)[number];
/** So far apart two colors still look like one that was meant, in OKLab. */
const NEAR = 0.04;
/** In more things, nobody would go through the list. */
const MOST = 2000;

export type Stray = {
  readonly color: string;
  readonly style: ColorStyle;
  readonly at: readonly { readonly id: ThingId; readonly part: ColorPart }[];
};
type Lab = readonly number[];
const labs = new Map<string, Lab | undefined>();
function seen(color: string): Lab | undefined {
  if (!labs.has(color)) labs.set(color, labIn(color));
  return labs.get(color);
}
function labIn(color: string): Lab | undefined {
  const parts = partsIn(color);
  // One that is seen through is meant to be another
  return parts === undefined || !['', 'ff'].includes(parts.alpha.toLowerCase())
    ? undefined
    : labOf(parts.rgb.map(linear));
}
const apart = (a: Lab, b: Lab): number => Math.hypot(...a.map((one, i) => one - (b[i] ?? 0)));

const hasPart = (thing: Thing, part: ColorPart): boolean =>
  thing.kind !== 'layer' &&
  (part === 'color'
    ? thing.text.some((run) => run.text !== '' && run.color === undefined)
    : part === 'stroke'
      ? thing.look.strokeWidth > 0
      : thing.kind === 'shape' && thing.look.gradient === undefined);

function straysOn(page: Page, stylesFor: ReturnType<typeof modesOn>): Stray[] {
  const found = page.things.flatMap((thing) => {
    if (thing.kind === 'layer' || thing.hidden) return [];
    const styles = stylesFor(thing.id).colors.flatMap((style) => {
      const lab = seen(style.color);
      return lab === undefined ? [] : [{ style, lab }];
    });
    return PARTS.flatMap((part) => {
      const color = colorOf(thing, part)?.toLowerCase();
      if (color === undefined || thing.styled?.[part] !== undefined) return [];
      if (!hasPart(thing, part)) return [];
      const lab = seen(color);
      const [nearest] = styles
        .map(({ style, lab: other }) => ({ style, far: lab ? apart(lab, other) : Infinity }))
        .toSorted((a, b) => a.far - b.far);
      return nearest === undefined || nearest.far > NEAR
        ? []
        : [{ color, style: nearest.style, at: { id: thing.id, part } }];
    });
  });
  const groups = Map.groupBy(found, ({ color, style }) => `${color} ${style.id}`);
  return [...groups.values()].flatMap((all) => {
    const [first] = all;
    return first === undefined ? [] : [{ ...first, at: all.map((one) => one.at) }];
  });
}

/** Those of the page, kept until the page or the styles are others: the panel asks at every change. */
export function strayColors(editor: Editor): () => readonly Stray[] {
  let last: { page: Page; styles: unknown; found: readonly Stray[] } | undefined;
  return () => {
    const page = editor.page();
    const diagram = editor.diagram();
    if (last?.page !== page || last.styles !== diagram.styles) {
      const styles = allStyles(diagram);
      const isNone = styles.colors.length === 0 || page.things.length > MOST;
      const found = isNone ? [] : straysOn(page, modesOn(page, styles));
      last = { page, styles: diagram.styles, found };
    }
    return last.found;
  };
}
