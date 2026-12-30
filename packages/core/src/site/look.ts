/** The look of the elements: one class for each look, however many have it, and the values of the styles by their names. */
import { isByHand, type Wide } from '../border';
import type { StyleId } from '../brands';
import { tidy } from '../canvas/marks';
import { motionRules } from '../draw/motionRules';
import { isBox, rulesOfShape, written } from '../editor/css';
import type { Rule } from '../editor/placeRules';
import { shownOf } from '../layered';
import type { Shape } from '../model';
import type { PaintKind } from '../paint';
import { CORNER_SMOOTH } from '../shapes/form';
import type { Family, Placed } from '../shapes/place';
import { CELL } from '../shapes/tables';
import { stylesIn, type Styles } from '../style';
import { naming } from './names';

/** What every page begins with. `family` is the font that most of its texts have. */
const baseOf = (family: string): string => `*,
::before,
::after {
  box-sizing: border-box;
}
[hidden] {
  display: none !important;
}
body {
  display: grid;
  min-height: 100vh;
  margin: 0;
  place-content: safe center;
  background: #e9ecef;
  color: #000000;
  font-family: ${family};
  line-height: 1.2;
  overflow-wrap: anywhere;
}
p,
ul,
ol {
  margin: 0;
}
ul,
ol {
  padding-left: 1.5em;
}
button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: inherit;
}
button,
[role='button'] {
  cursor: pointer;
}
a {
  color: inherit;
  text-decoration: none;
}

/* All screens stand in one place, and one of them is seen */
#app {
  display: grid;
  overflow: clip;
}
.screen {
  position: relative;
  grid-area: 1 / 1;
  outline: none;
}
.shade {
  grid-area: 1 / 1;
  background: rgb(0 0 0 / 40%);
}
`;
const CUT = `.cut {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
}
`;
const SCROLL = `.scroll {
  position: absolute;
  inset: 0;
  overflow: auto;
}
`;
const GROUP = `.group {
  display: contents;
}
`;
/** As the cells of a text are drawn. */
const TABLE = `td {
  padding: 0.15em 0.5em;
}
`;
const WAYS = `.ways[open] {
  position: fixed;
  display: grid;
  gap: 2px;
  max-width: 100vw;
  padding: 4px;
  margin: 0;
  border: 1px solid #c5ccd6;
  border-radius: 8px;
  background: #ffffff;
  box-shadow: 0 4px 16px rgb(0 0 0 / 20%);
}
.ways::backdrop {
  background: none;
}
.ways button {
  min-height: 44px;
  padding: 4px 12px;
  border-radius: 4px;
}
.ways button:hover,
.ways button:focus-visible {
  outline: 2px solid #2a5bd7;
  background: rgb(42 91 215 / 12%);
}
`;
const PARTS = { table: TABLE, cut: CUT, scroll: SCROLL, group: GROUP, ways: WAYS } as const;

/** What nobody has to say, as the page says it already. */
const USUAL: ReadonlyMap<string, string> = new Map([
  ['padding', '0'],
  ['color', '#000000'],
  ['line-height', '1.2'],
  ['text-align', 'left'],
]);
/** What the picture of a form says already, or what a picture has no use for. */
const FORMED =
  /^(?:background|border|border-width|border-radius|outline|box-shadow|filter|object-fit)$/u;
/** The words of a font, with what every device has after it. */
export const withFallback = (family: string): string => `${family}, Arial, sans-serif`;

/** A line in the middle of the edge that is wider would be seen to lie elsewhere, as CSS has it inside. */
const THICK = 4;
/** Lines that CSS has no words for, or only about. */
function isOddLine({ look }: Shape): boolean {
  const { border, dash, fill, stroke, strokeWidth, paints } = look;
  if (stroke === undefined) return false;
  const { place, sides, paints: over } = border ?? {};
  const isPainted = shownOf(over) !== undefined;
  const isFilled = fill !== undefined || shownOf(paints) !== undefined;
  return (
    isByHand(border) ||
    (isPainted && (!isFilled || dash.length > 0 || place === 'outside' || sides !== undefined)) ||
    (place === undefined && sides === undefined && strokeWidth > THICK)
  );
}
const ODD_PAINTS = new Set<PaintKind>(['grain', 'dots', 'checks', 'picture', 'shape']);
/** Patterns, edges and corners that CSS has no words for, or only about. */
const isOdd = (shape: Shape): boolean => hasOddLook(shape) || isOddLine(shape);
const hasOddLook = ({ look: { paints, effects }, params }: Shape): boolean =>
  shownOf(paints)?.some(({ as }) => ODD_PAINTS.has(as)) === true ||
  shownOf(effects)?.some(
    ({ as, until }) => as === 'texture' || (as === 'blur' && until !== undefined),
  ) === true ||
  (params[CORNER_SMOOTH] ?? 0) > 0 ||
  params['double'] === 1 ||
  params['glass'] === 1;
/** Whether CSS can draw the shape itself. */
export const isBoxy = (shape: Shape): boolean =>
  !isOdd(shape) &&
  (isBox(shape) || shape.shape === CELL) &&
  shape.look.sketch === undefined &&
  shape.look.fade === undefined &&
  shape.chart === undefined &&
  shape.way === undefined;

const NONE: Wide = { top: 0, right: 0, bottom: 0, left: 0 };
/** How much room its line takes in it: CSS has it within the box. */
export function linesOf(shape: Shape): Wide {
  const { stroke, strokeWidth: all, border } = shape.look;
  const isWithin =
    isBoxy(shape) &&
    shape.image === undefined &&
    shape.shape !== CELL &&
    border?.place !== 'outside';
  if (stroke === undefined || !isWithin) return NONE;
  return border?.sides ?? { top: all, right: all, bottom: all, left: all };
}
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
function edgeRules({ edges }: Placed): Rule[] {
  return SIDES.flatMap((side): Rule[] => {
    const edge = edges?.[side];
    if (edge?.stroke === undefined || edge.strokeWidth === 0) return [];
    const kind = edge.dash.length === 0 ? 'solid' : 'dashed';
    return [[`border-${side}`, `${String(tidy(edge.strokeWidth))}px ${kind} ${edge.stroke}`]];
  });
}

/** At all four sides of what it lies in. */
function inset(rules: readonly Rule[]): readonly Rule[] {
  const isAtSide = ([name, value]: Rule): boolean =>
    SIDES.some((side) => side === name) && value === '0';
  return rules.filter(isAtSide).length === SIDES.length
    ? rules.flatMap((rule): Rule[] =>
        isAtSide(rule) ? (rule[0] === 'left' ? [['inset', '0']] : []) : [rule],
      )
    : rules;
}

const block = (selector: string, lines: readonly string[]): string =>
  [`${selector} {`, ...lines.map((line) => `  ${line}`), '}'].join('\n');
type Known = {
  readonly family: Family;
  readonly styles: Styles;
  readonly font: string;
  /** What a style is called in the page. */
  readonly nameOf: (style: StyleId) => string;
};
export function looks({ family, styles, font, nameOf }: Known) {
  const nameFor = naming();
  ['screen', 'shade', 'cut', 'scroll', 'group', 'ways'].forEach((name) => {
    nameFor(name);
  });
  const classes = new Map<string, string>();
  const blocks: string[] = [];
  const used = new Set<keyof typeof PARTS>();
  const values = new Map<string, { readonly name: string; readonly value: string }>();
  /** A style that has another value here, as in a mode of its own, is not referred to. */
  const refer = (style: StyleId, value: string): string => {
    const known = values.get(style);
    if (known !== undefined) return known.value === value ? `var(--${known.name})` : value;
    if (!stylesIn(styles).some(({ id }) => id === style)) return value;
    const name = nameOf(style);
    values.set(style, { name, value });
    return `var(--${name})`;
  };
  /** `moving` has the name that its animations go by. */
  const put = (selector: string, lines: readonly string[], moving?: Shape): void => {
    const [rule, ...frames] = moving === undefined ? [] : motionRules(moving).split('\n');
    blocks.push(block(selector, [...lines, ...(rule === undefined ? [] : [rule])]));
    if (frames.length > 0) blocks.push(frames.join('\n'));
  };
  return {
    use(part: keyof typeof PARTS): void {
      used.add(part);
    },
    title(text: string): void {
      blocks.push(`/* ${text.replaceAll('*/', '* /').replaceAll(/\s+/gu, ' ')} */`);
    },
    /** What the shape says of itself. `isDrawn`: its form is a picture. */
    rulesFor(placed: Placed, isDrawn: boolean): Rule[] {
      const { shape } = placed;
      const all = inset(rulesOfShape(placed, { family, styles, refer, edgesOf: linesOf }));
      const said = all.flatMap(([name, value, style]): Rule[] => {
        const isUsual =
          value === undefined ||
          name === 'box-sizing' ||
          USUAL.get(name) === value ||
          (name === 'font-family' && withFallback(value) === font);
        if (isUsual || (isDrawn && FORMED.test(name))) return [];
        if (shape.shape === CELL && name === 'border') return [];
        return [[name, name === 'font-family' ? withFallback(value) : value, style]];
      });
      return shape.shape === CELL ? [...said, ...edgeRules(placed)] : said;
    },
    /** The class that has these rules. Elements that look the same share one, unless they move. */
    classFor(rules: readonly Rule[], wanted: string, moving?: Shape): string | undefined {
      const lines = rules.flatMap(written);
      if (lines.length === 0 && moving === undefined) return undefined;
      const key = lines.join('\n');
      const known = moving === undefined ? classes.get(key) : undefined;
      if (known !== undefined) return known;
      const name = nameFor(wanted);
      if (moving === undefined) classes.set(key, name);
      put(`.${name}`, lines, moving && { ...moving, name });
      return name;
    },
    /** The same for the only one that has the id. */
    forId(id: string, rules: readonly Rule[], moving?: Shape): void {
      put(`#${id}`, rules.flatMap(written), moving && { ...moving, name: id });
    },
    /** The whole style sheet. */
    text(): string {
      const named = [...values.values()].map(({ name, value }) => `  --${name}: ${value};`);
      return [
        ...(named.length === 0 ? [] : [`:root {\n${named.join('\n')}\n}`]),
        `${baseOf(font)}${[...used].map((part) => PARTS[part]).join('')}`,
        ...blocks,
        '',
      ].join('\n');
    },
  };
}
export type Looks = ReturnType<typeof looks>;
