/** What the parts of a sketched screen are drawn with. */
import { box, type Form, type Part } from './form';
import { closed, ellipse, jump, open, rounded, type Path } from './path';
import { around } from './turns';

export const pill = (x: number, y: number, w: number, h: number, by = 3): Path =>
  rounded(closed([x, y], [x + w, y], [x + w, y + h], [x, y + h]), Math.min(by, w / 2, h / 2));
export const down = (x: number, y: number, by: number): Path =>
  closed([x - by, y - by / 2], [x + by, y - by / 2], [x, y + by / 2]);
export const lines = (w: number, h: number, count: number, x = 0): Path[] =>
  Array.from({ length: count }, (_, i) => {
    const y = (h * (i + 0.5)) / count;
    return open([x, y], [i % 3 === 2 ? w * 0.7 : w, y]);
  });
export const spread = (count: number, w: number): number[] =>
  Array.from({ length: count }, (_, i) => (w * (i + 0.5)) / count);
export const solid = (...paths: readonly Path[]): Part[] =>
  paths.map((path) => ({ path, as: 'solid' }));
export const paper = (...paths: readonly Path[]): Part[] =>
  paths.map((path) => ({ path, as: 'paper' }));
export const magnifier = (x: number, y: number, r: number): Path[] => [
  ellipse(x - r, y - r, 2 * r, 2 * r),
  open([x + r * 0.7, y + r * 0.7], [x + r * 1.8, y + r * 1.8]),
];
export const person = (w: number, h: number): Path[] => [
  ellipse(w * 0.32, h * 0.1, w * 0.36, h * 0.42),
  [jump(w * 0.1, h), ...around([w / 2, h, w * 0.4, h * 0.4], 0.75, 1.25)],
];
export const bars = (w: number, h: number): Path[] =>
  [0.45, 0.75, 0.6, 0.95].map((part, i) => {
    const [x, wide] = [w * (0.12 + i * 0.22), w * 0.14];
    return closed([x, h], [x, h * (1 - part)], [x + wide, h * (1 - part)], [x + wide, h]);
  });

export const bare = (on: (w: number, h: number) => Part[]): Form => ({
  isBare: true,
  outline: box,
  on,
});
