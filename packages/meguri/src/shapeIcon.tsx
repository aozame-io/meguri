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

/** A shape as a small picture of itself, in the color of the text around it. */
export function ShapeIcon({ shape }: { shape: string }) {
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
  return (
    <svg className={s['icon']} viewBox={box} aria-hidden="true">
      {isBare(shape) || shape === 'chart' ? null : (
        <path
          className={
            fill === undefined
              ? (form.pen?.(params)?.wide ?? 1) > 1
                ? s['heavy']
                : undefined
              : s['solid']
          }
          strokeDasharray={dash.length === 0 ? undefined : '2 1'}
          d={small(
            isRounded(shape) ? rounded(outline, radiusOf(width, height, { arcSize: 30 })) : outline,
          )}
        />
      )}
      {parts
        .map((part) => ({ d: small(part.path), as: part.as, pen: part.pen }))
        .map(({ d, as, pen }) => (
          <path
            key={`${as} ${d}`}
            d={d}
            className={
              as === 'solid' || (as === 'paper' && fill !== undefined)
                ? s['solid']
                : as === 'paper'
                  ? s['covers']
                  : undefined
            }
            strokeDasharray={pen?.dash === undefined ? undefined : '2 1'}
          />
        ))}
    </svg>
  );
}
