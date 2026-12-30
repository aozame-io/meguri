/** What a shape looks like, as marks. */
import type { Box } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { effectOf } from '../effects';
import { shownOf } from '../layered';
import type { Look, Shape } from '../model';
import { canPaint } from '../paint';
import { isRectangle, radiiOf, roundingOf } from '../shapes/corners';
import { CORNER_SMOOTH, type Part, type Pen } from '../shapes/form';
import { canRound, formOf, isBare } from '../shapes/forms';
import { pathOfWay, sizedWay } from '../shapes/knots';
import { isLane, paramsOf } from '../shapes/lanes';
import { partOfPath, pathText, rounded, type Path } from '../shapes/path';
import { asRuled, drawnSize, settled, textBox, type Placed } from '../shapes/place';
import { TABLE } from '../shapes/tables';
import { guideAround } from './along';
import { alongText } from './alongText';
import { areaOf, borderInk, borderMarks, borderPaints, nibOf } from './borderMarks';
import { chartMarks } from './chartMarks';
import { blurredWhole, withEffects } from './effectMarks';
import { fadedWords } from './fading';
import { gradientId, gradientMark, shineMarks } from './gradient';
import { laneMarks } from './laneMarks';
import { numberMarks } from './numberMarks';
import { paintMarks } from './paintMarks';
import { pictureMarks } from './pictureMarks';
import { shadowMarks, withShadow } from './shadow';
import { tableMarks } from './tableMarks';
import { boxText } from './textMarks';
import { textured } from './texture';
import { inStyle, linked, pen, tooltipMarks, type DrawOptions } from './thingParts';

/** The look with what the form itself says of a line. */
const penned = (look: Look, own: Pen | undefined): Look =>
  own === undefined
    ? look
    : {
        ...look,
        strokeWidth: own.exact ?? look.strokeWidth * (own.wide ?? 1),
        dash: own.dash ?? look.dash,
      };

const partMark = ({ path, as, pen: nib, own }: Part, shapeLook: Look, paper: string): Mark[] => {
  const d = pathText(path);
  const look = penned({ ...shapeLook, stroke: own?.stroke ?? shapeLook.stroke }, nib);
  const [fill, opacity] = [own?.fill ?? paper, own?.opacity];
  if (as === 'ink') return [mark('path', { d, fill: 'none', opacity, ...nibOf(look) })];
  if (as === 'plain') return [mark('path', { d, fill, opacity })];
  if (as === 'solid') return [mark('path', { d, fill: look.stroke ?? 'none', ...pen(look) })];
  return [
    mark('path', { d, fill, opacity, ...nibOf(look) }),
    ...(as === 'shade' ? [mark('path', { d, fill: '#000000', 'fill-opacity': 0.06 })] : []),
  ];
};

/** The outline of a shape, from the corner of its box. */
export function shapePath({ shape, box }: Placed): Path {
  const [width, height] = drawnSize(shape, box);
  const params = paramsOf(shape);
  const outline = formOf(shape.shape).outline(width, height, params);
  const isRound = shape.look.rounded && canRound(shape.shape);
  return settled(
    shape,
    box,
    isRound ? rounded(outline, roundingOf({ ...shape, box }), params[CORNER_SMOOTH]) : outline,
  );
}

/** With the edge that a texture gives it. */
function uneven(form: Path, look: Look): Path {
  const texture = effectOf(look, 'texture');
  return texture === undefined ? form : textured(form, texture.blur, texture.spread);
}

export function transformOf({ box, rotation }: Placed): string {
  const [x, y] = [String(tidy(box.width / 2)), String(tidy(box.height / 2))];
  const turn = rotation === 0 ? '' : ` rotate(${String(tidy(rotation))} ${x} ${y})`;
  return `translate(${String(tidy(box.x))} ${String(tidy(box.y))})${turn}`;
}
/** The mark of a shape that is only at another place. */
export const movedMark = (before: Mark, placed: Placed): Mark => ({
  ...before,
  attrs: { ...before.attrs, transform: transformOf(placed) },
});

/** Drawn with the pen, it is hit where it is seen, not in the whole of its box. */
const edgeOf = ({ shape, box }: Placed): Path | undefined =>
  shape.way &&
  uneven(settled(shape, box, pathOfWay(sizedWay(shape.way, ...drawnSize(shape, box)))), shape.look);
const linedOf = ({ shape }: Placed): Look =>
  penned(shape.look, formOf(shape.shape).pen?.(paramsOf(shape)));
const aroundOf = ({ shape, box }: Placed, form: Path) => ({
  form,
  size: box,
  radii:
    isRectangle(shape) && effectOf(shape.look, 'texture') === undefined
      ? radiiOf({ ...shape, box })
      : undefined,
});
/** The box that the paints over the line of a shape go through, from the corner of its own. */
export function borderArea(at: Placed): Box | undefined {
  const placed = asRuled(at);
  const form = edgeOf(placed) ?? uneven(shapePath(placed), placed.shape.look);
  return areaOf(borderInk(aroundOf(placed, form), linedOf(placed)));
}

export function shapeMark(at: Placed, { measure, live }: DrawOptions): Mark {
  const placed = asRuled(at);
  const { shape, box, said } = placed;
  const { look } = shape;
  const { width, height } = box;
  const size = drawnSize(shape, box);
  const hasGradient = look.fill !== undefined && look.gradient !== undefined;
  const edge = edgeOf(placed);
  const fill = hasGradient ? `url(#${gradientId(look)})` : (look.fill ?? 'none');
  const outline = canPaint(shape) ? uneven(shapePath(placed), look) : shapePath(placed);
  const d = pathText(outline);
  const hasNoOutline = isBare(shape.shape);
  const isLine = shape.shape === 'line';
  const isInTable = shape.shape === TABLE || placed.edges !== undefined;
  // What lies over the fill also lies over the inner half of the edge, so that is drawn after it
  const paints = look.sketch === undefined && canPaint(shape) ? shownOf(look.paints) : undefined;
  const isFilled = look.fill !== undefined || paints !== undefined;
  const form = edge === undefined ? d : pathText(edge);
  const on = isInTable ? [] : (formOf(shape.shape).on?.(...size, paramsOf(shape)) ?? []);
  const lined = linedOf(placed);
  const nib = nibOf(lined);
  const around = aroundOf(placed, edge ?? outline);
  const { drawn = 1 } = look;
  const partly = (): Mark[] => [
    mark('path', { d: pathText(partOfPath(around.form, drawn)), fill: 'none', ...nib }),
  ];
  const border =
    drawn < 1 ? partly() : canPaint(shape) ? borderMarks({ d: form, ...around }, lined) : undefined;
  const linePaints =
    canPaint(shape) && look.sketch === undefined && drawn === 1 ? borderPaints(around, lined) : [];
  /** Whether the line is drawn by itself, after what lies on the fill. */
  const isApart = paints !== undefined || border !== undefined || linePaints.length > 0;
  const parts = on.flatMap((part) =>
    partMark(
      { ...part, path: settled(shape, box, part.path) },
      edge === undefined || !isApart ? look : { ...look, stroke: undefined },
      fill,
    ),
  );
  const forms: Mark[] = [
    ...tooltipMarks(shape, said, live),
    ...(hasGradient ? [gradientMark(look)] : []),
    ...(look.shadow && (!hasNoOutline || (edge !== undefined && isFilled))
      ? shadowMarks(look, form, box)
      : []),
    ...(live && edge !== undefined
      ? [
          mark('path', {
            d: pathText(edge),
            fill: isFilled ? 'transparent' : 'none',
            stroke: 'transparent',
            'stroke-width': Math.max(12, look.strokeWidth),
            'pointer-events': isFilled ? 'all' : 'stroke',
          }),
        ]
      : []),
    ...(live && edge === undefined && (hasNoOutline || isLine)
      ? [
          mark('rect', {
            x: 0,
            y: isLine ? height / 2 - 6 : 0,
            width,
            height: isLine ? 12 : height,
            fill: 'transparent',
            // What lies in a group is hit, not the group
            'pointer-events': shape.shape === 'group' ? 'none' : 'all',
          }),
        ]
      : []),
    ...(isInTable
      ? tableMarks(placed, { fill, live, pen })
      : isLane(shape)
        ? laneMarks(placed, { fill, pen: pen(look), live })
        : []),
    ...(hasNoOutline || isInTable || isLane(shape)
      ? []
      : [
          mark('path', {
            d,
            fill: isLine ? 'none' : fill,
            ...(isApart ? {} : nib),
            'pointer-events': live && !isLine ? 'all' : undefined,
          }),
        ]),
    ...(edge === undefined ? [] : parts),
    ...(paints === undefined ? [] : paintMarks(paints, box, form)),
    ...(isApart
      ? [
          mark('g', { 'pointer-events': 'none' }, [
            ...(border ?? [mark('path', { d: form, fill: 'none', ...nib })]),
            ...linePaints,
          ]),
        ]
      : []),
    ...(edge === undefined ? parts : []),
    ...(shape.params['glass'] === 1 && look.fill !== undefined && !hasNoOutline
      ? shineMarks(d)
      : []),
  ];
  const children: Mark[] = [
    ...withEffects(
      {
        marks: inStyle(forms, shape, live),
        form: edge ?? outline,
        size: box,
        casts: canPaint(shape),
      },
      look,
    ),
    ...(shape.image === undefined ? [] : framed(shape, box, { d, fill, live })),
    ...chartMarks({ ...shape, text: said?.text ?? shape.text }, box, measure),
    ...fadedWords(
      shape.textLook.along === undefined
        ? boxText(said?.text ?? shape.text, shape.textLook, textBox(placed), measure)
        : alongText(
            said?.text ?? shape.text,
            shape.textLook,
            guideAround(edge ?? outline, box),
            measure,
          ),
      look.fade,
    ),
    ...numberMarks(said, { x: 0, y: 0 }, false, measure),
  ];
  const made = mark(
    'g',
    {
      transform: transformOf(placed),
      opacity: look.opacity === 1 ? undefined : look.opacity,
      style: look.mix === undefined ? undefined : `mix-blend-mode:${look.mix}`,
      'data-thing': live ? shape.id : undefined,
    },
    blurredWhole(children, shape, box),
    shape.id,
  );
  return linked(made, shape.link, live);
}

/** A picture with what is behind it, its border and its shadow. In other shapes these belong to the form. */
function framed(
  shape: Shape,
  size: Box,
  { d, fill, live }: { d: string; fill: string; live: boolean },
): Mark[] {
  const { look } = shape;
  const { width, height } = size;
  const edge = look.rounded && canRound(shape.shape) ? d : undefined;
  const picture = pictureMarks(shape, { width, height }, edge);
  if (shape.shape !== 'image') return picture;
  const all = [
    ...(look.fill === undefined ? [] : inStyle([mark('path', { d, fill })], shape, live)),
    ...picture,
    ...(look.stroke === undefined
      ? []
      : inStyle([mark('path', { d, fill: 'none', ...pen(look) })], shape, live)),
  ];
  return look.shadow ? withShadow(all, look, size) : all;
}
