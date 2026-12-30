/** Numbers of a form that the files have as one list: the parts of a sketched pie with their colors, and a grid. */
import { box, inks, type Form, type Params, type Part } from './form';
import { CLOSE, jump, line, open, type Path } from './path';
import { around, disc } from './turns';

/** What such numbers are called here: this, and which one it is. */
export const LISTS = { parts: 'part', partColors: 'partColor', gridSize: 'grid' } as const;
export const PIE = 'mxgraph.mockup.graphics.pieChart';
export const ICON_GRID = 'mxgraph.mockup.graphics.iconGrid';

export function listIn(params: Params, name: keyof typeof LISTS): number[] {
  const found = Object.keys(params).filter((key) => /^\d+$/u.test(key.slice(LISTS[name].length)));
  return found
    .filter((key) => key.startsWith(LISTS[name]))
    .map((_, i) => params[`${LISTS[name]}${String(i)}`] ?? 0);
}

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const USUAL = { parts: [10, 20, 30], colors: [0x33_33_33, 0x66_66_66, 0x99_99_99] };
/** One part of the whole, from the top on against the clock, as the files have them. */
function slice(w: number, h: number, from: number, to: number): Path {
  if (to - from > 0.999) return disc(w, h);
  const angle = 2 * Math.PI * (1 - to);
  return [
    jump(w / 2, h / 2),
    line((w / 2) * (1 + Math.sin(angle)), (h / 2) * (1 - Math.cos(angle))),
    ...around([w / 2, h / 2, w / 2, h / 2], 1 - to, 1 - from),
    CLOSE,
  ];
}
export const pieForm: Form = {
  outline: disc,
  on(w, h, params) {
    const said = listIn(params, 'parts').filter((part) => part > 0);
    const parts = said.length === 0 ? USUAL.parts : said;
    const own = listIn(params, 'partColors');
    const colors = own.length === 0 ? USUAL.colors : own;
    const all = parts.reduce((sum, part) => sum + part, 0);
    let gone = 0;
    return parts.map((part, i): Part => {
      const from = gone;
      gone += part / all;
      return {
        path: slice(w, h, from, gone),
        as: 'paper',
        own: { fill: hex(colors[i % colors.length] ?? 0) },
      };
    });
  },
};

/** Places for pictures, each with a cross, and half as far apart as they are large. */
export const iconGrid: Form = {
  isBare: true,
  outline: box,
  on(w, h, params) {
    const [across = 3, down = 3] = listIn(params, 'gridSize').map((many) =>
      Math.min(50, Math.max(1, Math.round(many))),
    );
    const [wide, high] = [w / (across * 1.5 - 0.5), h / (down * 1.5 - 0.5)];
    return Array.from({ length: across * down }, (_, i) => {
      const [x, y] = [(i % across) * 1.5 * wide, Math.floor(i / across) * 1.5 * high];
      const [right, low] = [x + wide, y + high];
      const paper: Part = {
        path: [jump(x, y), line(right, y), line(right, low), line(x, low), CLOSE],
        as: 'paper',
      };
      return [paper, ...inks(open([x, y], [right, low]), open([right, y], [x, low]))];
    }).flat();
  },
};
