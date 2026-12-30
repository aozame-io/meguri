/**
 * Pictures that somebody else drew, such as the logos of a cloud, with the groups that go around them and drawings to
 * begin with. An app gives the editor such a set. It is read when the reader first looks into it.
 */
import type { Color, ThingId } from './brands';
import type { Box, Point } from './canvas/geometry';
import { newLine, newShape } from './file/fresh';
import { endAt, richOf, type Darks, type Line, type Shape, type Thing } from './model';

type Known = {
  /** The same in all versions and languages. */
  readonly id: string;
  /** What it is called in the list. */
  readonly name: string;
  /** The part of the list that it stands in. */
  readonly group: string;
  /** More words that it is found by, with spaces between them. */
  readonly uses?: string | undefined;
  /**
   * What it is called in `.drawio` files, such as `mxgraph.aws4.s3`, and the colors that it has there. A shape with that
   * name is drawn with this picture, unless someone gave it another color.
   */
  readonly inFiles?:
    | { readonly names: readonly string[]; readonly colors: readonly string[] }
    | undefined;
};
/** A picture with its name below it. */
export type SetIcon = Known & {
  readonly kind: 'icon';
  /** As a `data:` address. It is put into the drawing as it is. */
  readonly image: string;
  /** What stands below it. Left out, that is the name. */
  readonly label?: string | undefined;
  /** A color behind it, for a picture that cannot be seen on every paper. It is the same on dark paper. */
  readonly back?: Color | undefined;
};
/** An edge with a title, which other things are put into. */
export type SetFrame = Known & {
  readonly kind: 'frame';
  readonly width: number;
  readonly height: number;
  /** The color of the edge and the title. */
  readonly color: Color;
  /** Whether that color can be seen on dark paper too. Left out, it gets another lightness there. */
  readonly stays?: boolean | undefined;
  readonly fill?: Color | undefined;
  readonly edge?: 'dashed' | 'dotted' | undefined;
  /** The small picture in its corner, as a `data:` address. */
  readonly image?: string | undefined;
};
/** Something in a plan: an icon or a frame of the same set. */
export type Planned = Point & {
  /** The icon or the frame. */
  readonly of: string;
  /** What lines and other things call it. Left out, that is `of`. */
  readonly id?: string | undefined;
  /** The frame that it lies in. `x` and `y` are its place in there. */
  readonly in?: string | undefined;
  /** For a frame, when it is of another size than usual. */
  readonly width?: number | undefined;
  readonly height?: number | undefined;
  /** In place of its usual one. */
  readonly label?: string | undefined;
};
type Side = 'top' | 'right' | 'bottom' | 'left';
type PlannedLine = {
  readonly from: string;
  readonly to: string;
  readonly text?: string | undefined;
  /** The sides that it leaves and enters. Left out, they are those that suit the way. */
  readonly sides?: readonly [leaves: Side, enters: Side] | undefined;
};
/** Several of them, joined by lines. */
export type SetPlan = Known & {
  readonly kind: 'plan';
  readonly things: readonly Planned[];
  readonly lines: readonly PlannedLine[];
};
export type SetPart = SetIcon | SetFrame | SetPlan;

export type IconSet = {
  /** Such as the name of the cloud. */
  readonly name: string;
  /** Reads the parts, with names for readers of that locale. */
  readonly read: (locale: string) => Promise<readonly SetPart[]>;
  /** How the names of its parts in `.drawio` files begin. The set is read when a drawing has such a name. */
  readonly inFiles?: string | undefined;
  /** Whose pictures they are and how they may be used, with the page that says so. */
  readonly credit?: { readonly text: string; readonly href: string } | undefined;
};

const ICON = 60;
const CORNER = 30;
const SIDES = {
  top: { x: 0.5, y: 0 },
  right: { x: 1, y: 0.5 },
  bottom: { x: 0.5, y: 1 },
  left: { x: 0, y: 0.5 },
} as const satisfies Record<Side, Point>;
const DASHES = { dashed: [6, 4], dotted: [2, 3] } as const;

/** It stays that color on dark paper, where others get another lightness. */
const staying = (color: Color): { darks: Darks } => ({ darks: { [color]: color } });
function iconShape({ image, label, name, back }: SetIcon, parent: ThingId, at: Point): Shape {
  const box = { x: at.x, y: at.y, width: ICON, height: ICON };
  const shape = { ...newShape('image', parent, box), text: richOf(label ?? name), image };
  return back === undefined
    ? shape
    : { ...shape, ...staying(back), look: { ...shape.look, fill: back } };
}

function frameShape(frame: SetFrame, parent: ThingId, box: Box): Shape {
  const { name, color, edge, fill, image, stays } = frame;
  const shape = newShape('rectangle', parent, box);
  const left = image === undefined ? 10 : CORNER + 14;
  return {
    ...shape,
    text: richOf(name),
    container: true,
    ...(stays === true ? staying(color) : {}),
    foldable: false,
    look: { ...shape.look, fill, stroke: color, dash: edge === undefined ? [] : DASHES[edge] },
    textLook: {
      ...shape.textLook,
      color,
      align: 'left',
      valign: 'top',
      inset: { top: image === undefined ? 8 : 14, right: 8, bottom: 8, left },
    },
    ...(image === undefined
      ? {}
      : { image, small: { width: CORNER, height: CORNER, align: 'left', valign: 'top' } }),
  };
}

type Place = { readonly layer: ThingId; readonly route: Line['route'] };
function planThings(plan: SetPlan, parts: readonly SetPart[], { layer, route }: Place): Thing[] {
  const ids = new Map<string, ThingId>();
  const shapes = plan.things.flatMap((planned): Shape[] => {
    const { of, id = of, x, y, label } = planned;
    const part = parts.find((one) => one.id === of);
    const parent = ids.get(planned.in ?? '') ?? layer;
    if (part === undefined || part.kind === 'plan') return [];
    const shape =
      part.kind === 'icon'
        ? iconShape(label === undefined ? part : { ...part, label }, parent, { x, y })
        : frameShape({ ...part, name: label ?? part.name }, parent, {
            x,
            y,
            width: planned.width ?? part.width,
            height: planned.height ?? part.height,
          });
    ids.set(id, shape.id);
    return [shape];
  });
  const lines = plan.lines.flatMap(({ from, to, text = '', sides }): Line[] => {
    const [start, end] = [ids.get(from), ids.get(to)];
    const [leaves, enters] = sides?.map((side) => SIDES[side]) ?? [];
    if (start === undefined || end === undefined) return [];
    return [
      { ...newLine(layer, endAt(start, leaves), endAt(end, enters), route), text: richOf(text) },
    ];
  });
  return [...shapes, ...lines];
}

/** What a part of a set puts on the page. A plan is made of other `parts` of the set. */
export function partThings(part: SetPart, parts: readonly SetPart[], place: Place): Thing[] {
  if (part.kind === 'plan') return planThings(part, parts, place);
  if (part.kind === 'icon') return [iconShape(part, place.layer, { x: 0, y: 0 })];
  const { width, height } = part;
  return [frameShape(part, place.layer, { x: 0, y: 0, width, height })];
}
