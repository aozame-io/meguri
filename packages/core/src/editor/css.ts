import type { Wide } from '../border';
import type { StyleId } from '../brands';
import { tidy } from '../canvas/marks';
import { shownOf } from '../layered';
import type { Line, Look, Shape } from '../model';
import { canPaint } from '../paint';
import { radiusRule } from '../shapes/corners';
import { canRound, formOf } from '../shapes/forms';
import { hasSideTitle, isLane, paramsOf, titleOf } from '../shapes/lanes';
import { asRuled, type Family, type Placed } from '../shapes/place';
import type { Stack } from '../stack';
import { stylesFor, type StyledPart, type Styles } from '../style';
import { lettersLines } from '../textFlow';
/** The look of a thing in CSS, for whoever builds what was drawn. It is there to be read and copied, not to draw with. */
import { tiltRule } from '../tilt';
import { effectRules } from './effectRules';
import { alignRule, caseRule, cutRules, letterRules } from './flowRules';
import { backgroundOf, framedBackground } from './paintRules';
import { NO_EDGES, placeRules, px, type Rule, sides, sizeRules, within } from './placeRules';
import { stackAround } from './stackParts';

/** What the CSS of a thing is written from, beside the thing. */
type Around = {
  readonly family: Family;
  readonly styles: Styles;
  /** Writes a value that goes by a style, such as `var(--main)`. Left out, the name of the style is a note beside it. */
  readonly refer?: ((style: StyleId, value: string) => string) | undefined;
  /** How wide the lines of a shape are that take room in it. Left out, none does: the lengths are those of the drawing. */
  readonly edgesOf?: ((shape: Shape) => Wide) | undefined;
};

const FLEX = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' };
const ITEMS = { start: 'flex-start', center: 'center', end: 'flex-end', baseline: 'baseline' };

const stackRules = (
  { way, gap, wraps, columns, lineGap, padding, align, along }: Stack,
  { named, as }: Words,
  edges: Wide,
): Rule[] => [
  ...(way === 'row' && columns !== undefined
    ? ([
        ['display', 'grid'],
        ['grid-template-columns', `repeat(${String(columns)}, minmax(0, 1fr))`],
        ['align-items', ITEMS[align].replace('flex-', '')],
        ['justify-items', along === 'between' ? 'start' : along],
      ] satisfies Rule[])
    : ([
        ['display', 'flex'],
        ['flex-direction', way],
        ['flex-wrap', wraps === true ? 'wrap' : undefined],
        ['align-items', ITEMS[align]],
        ['justify-content', along === 'start' ? undefined : FLEX[along]],
      ] satisfies Rule[])),
  [
    'gap',
    (wraps === true || columns !== undefined) && lineGap !== undefined && lineGap !== gap
      ? `${px(lineGap)} ${px(gap)}`
      : as('gap', px(gap)),
    named('gap'),
  ],
  [
    'padding',
    sides(within(padding, edges)),
    // In the order of CSS
    [...new Set([named('down'), named('across')])]
      .filter((name) => name !== undefined)
      .join(', ') || undefined,
  ],
];

const TOWARD = { north: 'top', south: 'bottom', east: 'right', west: 'left' } as const;
const dashed = ({ dash }: Look): string =>
  dash.length === 0 ? 'solid' : (dash[0] ?? 0) <= 1 ? 'dotted' : 'dashed';

/** Both colors, where the thing has another one on dark paper. */
const tonesOf =
  ({ darks }: Shape | Line) =>
  (color: string | undefined): string | undefined => {
    const dark = color === undefined ? undefined : darks?.[color];
    return color === undefined || dark === undefined ? color : `light-dark(${color}, ${dark})`;
  };

/** A line outside of the edge is an `outline`, which takes no room. */
function borderRules(
  look: Look,
  stroke: string | undefined,
  name: string | undefined,
  isClear: boolean,
): Rule[] {
  const { border, strokeWidth } = look;
  if (stroke === undefined) return [];
  const own = border?.sides;
  if (own !== undefined)
    return [
      ['border', `${dashed(look)} ${stroke}`, name],
      ['border-width', [own.top, own.right, own.bottom, own.left].map(px).join(' ')],
    ];
  // The colors of the line lie behind it then
  if (isClear) return [['border', `${px(strokeWidth)} solid transparent`]];
  return [
    [
      border?.place === 'outside' ? 'outline' : 'border',
      `${px(strokeWidth)} ${dashed(look)} ${stroke}`,
      name,
    ],
  ];
}
function lookRules(shape: Shape, { named, as }: Words): Rule[] {
  const { look } = shape;
  const { gradientTo, opacity } = look;
  const [plainFill, gradient, plainStroke] = [look.fill, look.gradient, look.stroke].map(
    tonesOf(shape),
  );
  const fill = plainFill === undefined ? undefined : as('fill', plainFill);
  const stroke = plainStroke === undefined ? undefined : as('stroke', plainStroke);
  const radius =
    shape.shape === 'ellipse'
      ? '50%'
      : look.rounded && canRound(shape.shape)
        ? radiusRule(shape)
        : undefined;
  const isPlain = fill === undefined || gradient === undefined;
  const paints = canPaint(shape) ? shownOf(look.paints) : undefined;
  const plain = isPlain
    ? fill
    : gradientTo === 'radial'
      ? `radial-gradient(${fill}, ${gradient})`
      : `linear-gradient(to ${TOWARD[gradientTo]}, ${fill}, ${gradient})`;
  const { border } = look;
  const over =
    canPaint(shape) &&
    // Without a fill, they would be seen all over the shape
    (plain ?? paints) !== undefined &&
    stroke !== undefined &&
    border?.place !== 'outside' &&
    border?.sides === undefined
      ? shownOf(border?.paints)
      : undefined;
  return [
    [
      'background',
      over !== undefined && stroke !== undefined
        ? framedBackground(
            { paints: paints ?? [], color: plain },
            { paints: over, color: stroke },
            tonesOf(shape),
          )
        : paints === undefined
          ? plain
          : backgroundOf(paints, plain, tonesOf(shape)),
      isPlain && paints === undefined && over === undefined ? named('fill') : undefined,
    ],
    ...borderRules(look, stroke, named('stroke'), over !== undefined),
    ['border-radius', radius === undefined ? undefined : as('radius', radius), named('radius')],
    ...effectRules(look, canPaint(shape), shape.image === undefined ? undefined : shape.tone),
    ['opacity', opacity === 1 ? undefined : String(tidy(opacity))],
  ];
}

const isWord = (name: string): boolean => /^[a-z][\w-]*$/iu.test(name);
const familyIn = (family: string): string =>
  family
    .split(',')
    .map((name) => name.trim().replaceAll(/["\\\n]/gu, ''))
    .map((name) => (isWord(name) ? name : `"${name}"`))
    .join(', ');

const textRules = (thing: Shape | Line, { named, as }: Words): Rule[] => {
  const { textLook: look } = thing;
  const color = tonesOf(thing)(look.color) ?? look.color;
  return [
    ['color', as('color', color), named('color')],
    ['font-family', familyIn(look.family), named('text')],
    ['font-size', px(look.size)],
    ['font-weight', look.bold ? '700' : look.weight?.toString()],
    ['font-style', look.italic ? 'italic' : undefined],
    ['text-decoration', lettersLines(look, look)],
    ['line-height', String(tidy(look.lineHeight))],
    ['letter-spacing', look.letterSpacing === 0 ? undefined : px(look.letterSpacing)],
    ['text-align', alignRule(look)],
    ['text-transform', caseRule(look.letterCase)],
    ...letterRules(look),
    ...cutRules(look),
    ['white-space', look.wraps ? undefined : 'nowrap'],
    ['writing-mode', look.sideways ? 'sideways-lr' : undefined],
  ];
};

/** The name of the style that something goes by. */
type Named = (what: StyledPart) => string | undefined;
type Words = {
  /** What is noted beside a value. */
  readonly named: Named;
  /** A value as it is written. */
  readonly as: (what: StyledPart, value: string) => string;
};
/** What can be a value by itself. The others are parts of a longer one, or many at once. */
const REFERRED: ReadonlySet<StyledPart> = new Set(['fill', 'stroke', 'color', 'gap', 'radius']);
const wordsOf = ({ styled }: Shape | Line, { styles, refer }: Around): Words => ({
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

/** A name is what somebody typed: it may not end the comment that it stands in. */
export const written = ([name, value, style]: Rule): string[] =>
  value === undefined
    ? []
    : [
        `${name}: ${value};${style === undefined ? '' : ` /* ${style.replaceAll('*/', '* /').replaceAll('\n', ' ')} */`}`,
      ];

const OVERFLOWS = { none: 'hidden', both: 'auto', down: 'hidden auto', across: 'auto hidden' };
const FITS = { whole: 'contain', cover: 'cover', stretch: 'fill' } as const;
/** Whether CSS has a box like it. Others are better taken along as a picture. */
export const isBox = ({ shape }: Shape): boolean =>
  shape === 'ellipse' ||
  shape === 'text' ||
  shape === 'group' ||
  shape === 'image' ||
  (canRound(shape) && formOf(shape) === formOf('rectangle'));

/** The title of a lane takes room too, of which the padding knows nothing. */
function belowTitle(shape: Shape, edges: Wide): Wide {
  if (!isLane(shape)) return edges;
  const title = titleOf(shape.box.width, shape.box.height, paramsOf(shape));
  return hasSideTitle(shape)
    ? { ...edges, left: edges.left - title }
    : { ...edges, top: edges.top - title };
}
/** All that CSS says of a shape, in its order. What has no value is left out when it is written. */
export function rulesOfShape(placed: Placed, about: Around): Rule[] {
  const { family, edgesOf = () => NO_EDGES } = about;
  const { shape } = asRuled(placed);
  const parent = family.byId.get(shape.parent ?? '');
  const home = parent?.kind === 'shape' && shape.placed === undefined ? parent : undefined;
  const stack = stackAround(family, shape)?.stack;
  const words = wordsOf(shape, about);
  const edges = edgesOf(shape);
  const { inset } = shape.textLook;
  const hasText = shape.text.length > 0;
  return [
    ...(home === undefined || stack !== undefined ? [] : placeRules(shape, home, edgesOf(home))),
    ['transform', shape.tilt && tiltRule(shape.tilt)],
    ...sizeRules(shape, home, stack),
    [
      'grid-column',
      stack?.columns !== undefined && shape.span !== undefined
        ? `span ${String(Math.min(stack.columns, shape.span))}`
        : undefined,
    ],
    // The lengths here are from edge to edge
    ['box-sizing', 'border-box'],
    ...(shape.stack === undefined ? [] : stackRules(shape.stack, words, belowTitle(shape, edges))),
    ['padding', hasText && shape.stack === undefined ? sides(within(inset, edges)) : undefined],
    ...lookRules(shape, words),
    ['overflow', shape.clips === true ? OVERFLOWS[shape.scrolls ?? 'none'] : undefined],
    ['object-fit', shape.image === undefined ? undefined : FITS[shape.fit ?? 'whole']],
    ...(hasText ? textRules(shape, words) : []),
  ];
}
export function cssOfShape(placed: Placed, around: Around): string {
  const { shape } = asRuled(placed);
  return [
    ...(isBox(shape) ? [] : ['/* Not a box: take its form as an SVG */']),
    ...rulesOfShape(placed, around).flatMap(written),
  ].join('\n');
}

/** A line is no box. In CSS there are the words of SVG for it. */
export function cssOfLine(line: Line, around: Around): string {
  const { look } = line;
  const words = wordsOf(line, around);
  const { named } = words;
  const dash = look.dash.map((length) => px(length * Math.max(1, look.strokeWidth)));
  const rules: Rule[] = [
    ['fill', 'none'],
    ['stroke', tonesOf(line)(look.stroke) ?? 'none', named('stroke')],
    ['stroke-width', px(look.strokeWidth)],
    ['stroke-dasharray', dash.length === 0 ? undefined : dash.join(' ')],
    ['opacity', look.opacity === 1 ? undefined : String(tidy(look.opacity))],
    ...(line.text.length === 0 ? [] : textRules(line, words)),
  ];
  return rules.flatMap(written).join('\n');
}
