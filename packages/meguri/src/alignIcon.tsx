/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { AlignTo, Axis } from '@meguri-dev/core/internal';

type Bar = readonly [x: number, y: number, width: number, height: number];
/** The line they stand along, and two shapes at it. Drawn for what goes across; the others are the same, turned. */
const ACROSS: Readonly<Record<'start' | 'middle' | 'end' | 'spread' | 'size', readonly Bar[]>> = {
  start: [
    [2, 1.5, 1, 13],
    [4.5, 3.5, 9, 3.5],
    [4.5, 9, 5.5, 3.5],
  ],
  middle: [
    [7.5, 1.5, 1, 13],
    [3, 3.5, 10, 3.5],
    [5, 9, 6, 3.5],
  ],
  end: [
    [13, 1.5, 1, 13],
    [2.5, 3.5, 9, 3.5],
    [6, 9, 5.5, 3.5],
  ],
  spread: [
    [1.5, 1.5, 1, 13],
    [6, 4, 4, 8],
    [13.5, 1.5, 1, 13],
  ],
  size: [
    [2, 1.5, 1, 13],
    [4, 3.5, 8, 3.5],
    [4, 9, 8, 3.5],
    [13, 1.5, 1, 13],
  ],
};
export type AlignIconName = AlignTo | `spread-${Axis}` | `size-${Axis}`;
const NAMES: Readonly<Record<AlignIconName, readonly [keyof typeof ACROSS, Axis]>> = {
  left: ['start', 'x'],
  center: ['middle', 'x'],
  right: ['end', 'x'],
  top: ['start', 'y'],
  middle: ['middle', 'y'],
  bottom: ['end', 'y'],
  'spread-x': ['spread', 'x'],
  'spread-y': ['spread', 'y'],
  'size-x': ['size', 'x'],
  'size-y': ['size', 'y'],
};

export function AlignIcon({ name }: { name: AlignIconName }) {
  const [bars, axis] = NAMES[name];
  return (
    <svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      {ACROSS[bars].map(([x, y, width, height]) => (
        <rect
          key={`${String(x)} ${String(y)}`}
          x={axis === 'x' ? x : y}
          y={axis === 'x' ? y : x}
          width={axis === 'x' ? width : height}
          height={axis === 'x' ? height : width}
          rx={0.5}
        />
      ))}
    </svg>
  );
}

/** Two shapes, and the ways between their places. */
export function SwapIcon() {
  return (
    <svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x={1.5} y={1.5} width={5} height={5} rx={0.5} />
      <rect x={9.5} y={9.5} width={5} height={5} rx={0.5} />
      <path
        d="M9 4h3v3M10.5 5.7 12 7.2l1.5-1.5M7 12H4V9M2.5 10.3 4 8.8l1.5 1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
      />
    </svg>
  );
}
