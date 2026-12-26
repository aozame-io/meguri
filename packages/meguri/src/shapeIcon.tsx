/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */

import {
  closed,
  FRAME,
  formNameOf,
  formOf,
  iconLook,
  iconParams,
  ink,
  isBare,
  isRounded,
  DATA_TABLE,
  ITEM_LIST,
  LANE_TABLE,
  mapped,
  open,
  type Part,
  type Path,
  pathText,
  radiusOf,
  rounded,
  sizeOf,
  TABLE,
  TITLED_TABLE,
  UML_CLASS,
} from '@meguri-dev/core/internal';

import s from './palette.module.css';

const [WIDE, HIGH] = [30, 22];
const across = (width: number, ...at: readonly number[]): Part[] =>
  at.map((y) => ink(open([0, y], [width, y])));
const down = (top: number, height: number, ...at: readonly number[]): Part[] =>
  at.map((x) => ink(open([x, top], [x, height])));
/** The lines of what is made of several things on the page. */
const INSIDE: Readonly<Record<string, readonly Part[]>> = {
  [FRAME]: [35, 85, 135].map((y) => ink(closed([30, y], [170, y], [170, y + 30], [30, y + 30]))),
  [ITEM_LIST]: across(120, 22, 41, 60),
  // The title, and the keys on the left of the columns
  [DATA_TABLE]: [...across(120, 18), ...down(18, 60, 34)],
  [UML_CLASS]: across(120, 22, 50),
  [TABLE]: [...across(180, 40, 80), ...down(0, 120, 60, 120)],
  [TITLED_TABLE]: [...across(180, 40, 95), ...down(40, 150, 60, 120)],
  chart: [
    ink(open([0, 0], [0, 240], [360, 240])),
    ...[90, 190, 290].map((x, i) =>
      ink(closed([x - 30, 240], [x - 30, 150 - i * 60], [x + 30, 150 - i * 60], [x + 30, 240])),
    ),
  ],
  [LANE_TABLE]: [...across(280, 60, 150), ...down(60, 240, 60, 170)],
};

type Drawn = {
  readonly box: string;
  readonly outline: { readonly d: string; readonly className: string | undefined } | undefined;
  readonly isDashed: boolean;
  readonly parts: readonly {
    readonly d: string;
    readonly as: Part['as'];
    readonly className: string | undefined;
    readonly isDashed: boolean;
  }[];
};
function drawn(shape: string): Drawn {
  const { width, height } = sizeOf(shape);
  const scale = Math.min(WIDE / width, HIGH / height);
  const form = formOf(formNameOf(shape));
  const small = (path: Path): string =>
    pathText(mapped(path, ({ x, y }) => ({ x: x * scale, y: y * scale })));
  const params = iconParams(shape);
  const outline = form.outline(width, height, params);
  const box = `-1 -1 ${String(width * scale + 2)} ${String(height * scale + 2)}`;
  const { fill, dash = [] } = iconLook(shape);
  const parts = INSIDE[shape] ?? form.on?.(width, height, params) ?? [];
  const lineClass = (form.pen?.(params)?.wide ?? 1) > 1 ? s['heavy'] : undefined;
  return {
    box,
    outline:
      isBare(shape) || shape === 'chart'
        ? undefined
        : {
            className: fill === undefined ? lineClass : s['solid'],
            d: small(
              isRounded(shape)
                ? rounded(outline, radiusOf(width, height, { arcSize: 30 }))
                : outline,
            ),
          },
    isDashed: dash.length > 0,
    parts: parts.map(({ path, as, pen }) => ({
      d: small(path),
      as,
      className:
        as === 'solid' || (as === 'paper' && fill !== undefined)
          ? s['solid']
          : as === 'paper'
            ? s['covers']
            : undefined,
      isDashed: pen?.dash !== undefined,
    })),
  };
}

/** Each is worked out once: the whole palette is rendered again with every step of an edit. */
const known = new Map<string, Drawn>();

/** A shape as a small picture of itself, in the color of the text around it. */
export function ShapeIcon({ shape }: { shape: string }) {
  const icon = known.get(shape) ?? drawn(shape);
  known.set(shape, icon);
  const { box, outline, isDashed, parts } = icon;
  return (
    <svg className={s['icon']} viewBox={box} aria-hidden="true">
      {outline === undefined ? null : (
        <path
          className={outline.className}
          strokeDasharray={isDashed ? '2 1' : undefined}
          d={outline.d}
        />
      )}
      {parts.map((part) => (
        <path
          key={`${part.as} ${part.d}`}
          d={part.d}
          className={part.className}
          strokeDasharray={part.isDashed ? '2 1' : undefined}
        />
      ))}
    </svg>
  );
}
