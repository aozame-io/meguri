/** Lines under letters that are not plain ones. They are shapes of their own, as not every browser has them in the text of an SVG. */
import { mark, tidy, type Mark } from '../canvas/marks';
import type { TextFlow } from '../textFlow';

/** How far below the letters it is, and how thick, in parts of their size. */
export const UNDERLINE = { below: 0.1, thick: 0.07 };
const { below: BELOW, thick: THICK } = UNDERLINE;
/** So many waves there are in as much room as the letters are large. */
const WAVES = 1.5;

type Under = { readonly x: number; readonly base: number; readonly width: number };

/** Up and down, and even again at the end, so that the next one goes on from there. */
function waves(x: number, y: number, width: number, size: number): string {
  const count = Math.max(1, Math.round((width / size) * WAVES)) * 2;
  const half = width / count;
  const ups = Array.from({ length: count }, (_, i) => {
    const up = (i % 2 === 0 ? -1 : 1) * THICK * 2.5 * size;
    return `q${String(tidy(half / 2))} ${String(tidy(up))} ${String(tidy(half))} 0`;
  });
  return `M${String(tidy(x))} ${String(tidy(y))}${ups.join('')}`;
}

export function underline(
  { underlineAs, underlineThick, underlineBelow, underlineColor }: TextFlow,
  { x, base, width }: Under,
  size: number,
  color: string,
): Mark {
  const thick = underlineThick ?? THICK * size;
  const y = base + (underlineBelow === undefined ? BELOW * size : underlineBelow + thick / 2);
  const line = (at: number): string =>
    `M${String(tidy(x))} ${String(tidy(at))}H${String(tidy(x + width))}`;
  const d = {
    plain: () => line(y),
    double: () => line(y) + line(y + 2 * thick),
    dotted: () => line(y),
    dashed: () => line(y),
    // A little lower, so that it stays clear of the letters
    wavy: () => waves(x, y + thick, width, size),
  }[underlineAs ?? 'plain']();
  const dashes = {
    plain: undefined,
    dotted: [1, 1],
    dashed: [3, 2],
    double: undefined,
    wavy: undefined,
  }[underlineAs ?? 'plain'];
  return mark('path', {
    d,
    fill: 'none',
    stroke: underlineColor ?? color,
    'stroke-width': tidy(thick),
    'stroke-dasharray': dashes?.map((part) => tidy(part * thick)).join(' '),
  });
}
