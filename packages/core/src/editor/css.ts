/** The look of a thing in CSS, for whoever builds what was drawn. It is there to be read and copied, not to draw with. */
import { tidy } from '../canvas/marks';
import { shownOf } from '../layered';
import type { Line, Look, Shape } from '../model';
import { canPaint } from '../paint';
import { radiusRule } from '../shapes/corners';
import { canRound, formOf } from '../shapes/forms';
import { asRuled, type Family, type Placed } from '../shapes/place';
import { stylesFor, type Styles } from '../style';
import { lettersLines } from '../textFlow';
import { effectRules } from './effectRules';
import { alignRule, caseRule, cutRules } from './flowRules';
import { placeRules, px, sides, sizeRules, stackRules, type Named, type Rule } from './layoutRules';
import { backgroundOf, framedBackground } from './paintRules';
import { stackAround } from './stackParts';

/** What the CSS of a thing is written from, beside the thing. */
type Around = { readonly family: Family; readonly styles: Styles };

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
    ['text-decoration', lettersLines(look, look)],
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
