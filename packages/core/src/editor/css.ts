/** The look of a thing in CSS, for whoever builds what was drawn. It is there to be read and copied, not to draw with. */
import { tidy } from '../canvas/marks';
import type { Line, Look, Shape } from '../model';
import { canPaint } from '../paint';
import { radiusRule } from '../shapes/corners';
import { canRound, formOf } from '../shapes/forms';
import { asRuled, type Family, type Placed } from '../shapes/place';
import type { Stack } from '../stack';
import { stylesFor, type StyledPart, type Styles } from '../style';
import { effectRules } from './effectRules';
import { alignRule, caseRule, cutRules } from './flowRules';
import { backgroundOf } from './paintRules';
import { stackAround } from './stackParts';

/** What the CSS of a thing is written from, beside the thing. */
type Around = { readonly family: Family; readonly styles: Styles };
type Rule = readonly [name: string, value: string | undefined, style?: string | undefined];

const px = (value: number): string => (tidy(value) === 0 ? '0' : `${String(tidy(value))}px`);
const FLEX = { start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between' };
const ITEMS = { start: 'flex-start', center: 'center', end: 'flex-end', baseline: 'baseline' };

/** The four sides, as short as CSS has them. */
function sides(values: readonly [number, number, number, number]): string {
  const [top, right, bottom, left] = values.map(px);
  if (top === bottom && right === left) return top === right ? `${top}` : `${top} ${right}`;
  return [top, right, bottom, left].join(' ');
}

/** Where one side stands in a length: from the end that it moves with. */
const sideRules = (
  [start, end]: readonly [string, string],
  [from, length, whole]: readonly [number, number, number],
  anchor: 'end' | 'both' | 'center' | 'scale' | undefined,
): Rule[] => {
  const rest = px(whole - from - length);
  if (anchor === 'end') return [[end, rest]];
  if (anchor === 'both')
    return [
      [start, px(from)],
      [end, rest],
    ];
  if (anchor === 'scale' && whole > 0) return [[start, `${String(tidy((from / whole) * 100))}%`]];
  if (anchor !== 'center') return [[start, px(from)]];
  const by = tidy(from - whole / 2);
  return [[start, by === 0 ? '50%' : `calc(50% ${by < 0 ? '-' : '+'} ${px(Math.abs(by))})`]];
};
/** Where a shape is held to in what it lies in: from the sides that it moves with. */
function placeRules({ box, anchors, rotation }: Shape, home: Shape): Rule[] {
  return [
    ['position', 'absolute'],
    ...sideRules(['left', 'right'], [box.x, box.width, home.box.width], anchors?.x),
    ...sideRules(['top', 'bottom'], [box.y, box.height, home.box.height], anchors?.y),
    ['rotate', rotation === 0 ? undefined : `${String(tidy(rotation))}deg`],
  ];
}

const limit = (name: string, value: number | undefined): Rule => [
  name,
  value === undefined ? undefined : px(value),
];
function sizeRules(shape: Shape, home: Shape | undefined, stack: Stack | undefined): Rule[] {
  const { box, sizing = {}, anchors } = shape;
  const side = (name: 'width' | 'height', axis: 'x' | 'y'): Rule[] => {
    const isAlong = stack !== undefined && (stack.way === 'row') === (name === 'width');
    if (sizing[name] === 'content') return [[name, 'fit-content']];
    if (sizing[name] === 'fill' && isAlong && stack.columns !== undefined)
      return [['justify-self', 'stretch']];
    if (sizing[name] === 'fill' && stack !== undefined)
      return [isAlong ? ['flex', '1'] : ['align-self', 'stretch']];
    const whole = home?.box[name] ?? 0;
    if (stack === undefined && whole > 0) {
      if (anchors?.[axis] === 'both') return [];
      if (anchors?.[axis] === 'scale')
        return [[name, `${String(tidy((box[name] / whole) * 100))}%`]];
    }
    // What does not fit in is not pressed together here
    return [[name, px(box[name])], ...(isAlong ? [['flex-shrink', '0'] as const] : [])];
  };
  return [
    ...side('width', 'x'),
    ...side('height', 'y'),
    limit('min-width', sizing.leastWidth),
    limit('max-width', sizing.mostWidth),
    limit('min-height', sizing.leastHeight),
    limit('max-height', sizing.mostHeight),
  ];
}

const stackRules = (
  { way, gap, wraps, columns, lineGap, padding, align, along }: Stack,
  named: Named,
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
      : px(gap),
    named('gap'),
  ],
  [
    'padding',
    sides([padding.top, padding.right, padding.bottom, padding.left]),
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
function borderRules(look: Look, stroke: string | undefined, name: string | undefined): Rule[] {
  const { border, strokeWidth } = look;
  if (stroke === undefined) return [];
  const own = border?.sides;
  if (own !== undefined)
    return [
      ['border', `${dashed(look)} ${stroke}`, name],
      ['border-width', [own.top, own.right, own.bottom, own.left].map(px).join(' ')],
    ];
  return [
    [
      border?.place === 'outside' ? 'outline' : 'border',
      `${px(strokeWidth)} ${dashed(look)} ${stroke}`,
      name,
    ],
  ];
}
function lookRules(shape: Shape, named: Named): Rule[] {
  const { look } = shape;
  const { gradientTo, opacity } = look;
  const [fill, gradient, stroke] = [look.fill, look.gradient, look.stroke].map(tonesOf(shape));
  const radius =
    shape.shape === 'ellipse'
      ? '50%'
      : look.rounded && canRound(shape.shape)
        ? radiusRule(shape)
        : undefined;
  const isPlain = fill === undefined || gradient === undefined;
  const paints = canPaint(shape) ? look.paints : undefined;
  const plain = isPlain
    ? fill
    : gradientTo === 'radial'
      ? `radial-gradient(${fill}, ${gradient})`
      : `linear-gradient(to ${TOWARD[gradientTo]}, ${fill}, ${gradient})`;
  return [
    [
      'background',
      paints === undefined ? plain : backgroundOf(paints, plain, tonesOf(shape)),
      isPlain && paints === undefined ? named('fill') : undefined,
    ],
    ...borderRules(look, stroke, named('stroke')),
    ['border-radius', radius, named('radius')],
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

const textRules = (thing: Shape | Line, named: Named): Rule[] => {
  const { textLook: look } = thing;
  return [
    ['color', tonesOf(thing)(look.color), named('color')],
    ['font-family', familyIn(look.family), named('text')],
    ['font-size', px(look.size)],
    ['font-weight', look.bold ? '700' : undefined],
    ['font-style', look.italic ? 'italic' : undefined],
    [
      'text-decoration',
      [look.underline ? 'underline' : [], look.strike ? 'line-through' : []].flat().join(' ') ||
        undefined,
    ],
    ['line-height', String(tidy(look.lineHeight))],
    ['letter-spacing', look.letterSpacing === 0 ? undefined : px(look.letterSpacing)],
    ['text-align', alignRule(look)],
    ['text-transform', caseRule(look.letterCase)],
    ...cutRules(look),
    ['white-space', look.wraps ? undefined : 'nowrap'],
    ['writing-mode', look.sideways ? 'sideways-lr' : undefined],
  ];
};

/** The name of the style that something goes by. */
type Named = (what: StyledPart) => string | undefined;
const namesOf =
  ({ styled }: Shape | Line, styles: Styles): Named =>
  (what) => {
    const id = styled?.[what];
    if (id === undefined) return undefined;
    return stylesFor(styles, what).find((style) => style.id === id)?.name;
  };

/** A name is what somebody typed: it may not end the comment that it stands in. */
const written = ([name, value, style]: Rule): string[] =>
  value === undefined
    ? []
    : [
        `${name}: ${value};${style === undefined ? '' : ` /* ${style.replaceAll('*/', '* /').replaceAll('\n', ' ')} */`}`,
      ];

const OVERFLOWS = { none: 'hidden', both: 'auto', down: 'hidden auto', across: 'auto hidden' };
const FITS = { whole: 'contain', cover: 'cover', stretch: 'fill' } as const;
/** Whether CSS has a box like it. Others are better taken along as a picture. */
const isBox = ({ shape }: Shape): boolean =>
  shape === 'ellipse' ||
  shape === 'text' ||
  shape === 'group' ||
  shape === 'image' ||
  (canRound(shape) && formOf(shape) === formOf('rectangle'));

export function cssOfShape(placed: Placed, { family, styles }: Around): string {
  const { shape } = asRuled(placed);
  const parent = family.byId.get(shape.parent ?? '');
  const home = parent?.kind === 'shape' && shape.placed === undefined ? parent : undefined;
  const stack = stackAround(family, shape)?.stack;
  const named = namesOf(shape, styles);
  const { inset } = shape.textLook;
  const hasText = shape.text.length > 0;
  const rules: Rule[] = [
    ...(home === undefined || stack !== undefined ? [] : placeRules(shape, home)),
    ...sizeRules(shape, home, stack),
    [
      'grid-column',
      stack?.columns !== undefined && shape.span !== undefined
        ? `span ${String(Math.min(stack.columns, shape.span))}`
        : undefined,
    ],
    // The lengths here are from edge to edge
    ['box-sizing', 'border-box'],
    ...(shape.stack === undefined ? [] : stackRules(shape.stack, named)),
    [
      'padding',
      hasText && shape.stack === undefined
        ? sides([inset.top, inset.right, inset.bottom, inset.left])
        : undefined,
    ],
    ...lookRules(shape, named),
    ['overflow', shape.clips === true ? OVERFLOWS[shape.scrolls ?? 'none'] : undefined],
    ['object-fit', shape.image === undefined ? undefined : FITS[shape.fit ?? 'whole']],
    ...(hasText ? textRules(shape, named) : []),
  ];
  return [
    ...(isBox(shape) ? [] : ['/* Not a box: take its form as an SVG */']),
    ...rules.flatMap(written),
  ].join('\n');
}

/** A line is no box. In CSS there are the words of SVG for it. */
export function cssOfLine(line: Line, { styles }: Around): string {
  const { look } = line;
  const named = namesOf(line, styles);
  const dash = look.dash.map((length) => px(length * Math.max(1, look.strokeWidth)));
  const rules: Rule[] = [
    ['fill', 'none'],
    ['stroke', tonesOf(line)(look.stroke) ?? 'none', named('stroke')],
    ['stroke-width', px(look.strokeWidth)],
    ['stroke-dasharray', dash.length === 0 ? undefined : dash.join(' ')],
    ['opacity', look.opacity === 1 ? undefined : String(tidy(look.opacity))],
    ...(line.text.length === 0 ? [] : textRules(line, named)),
  ];
  return rules.flatMap(written).join('\n');
}
