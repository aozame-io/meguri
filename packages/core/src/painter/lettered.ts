import { facesFor } from '../draw/fontFaces';
import { realOf } from './forms';
/** A text as a picture, for what a canvas cannot do with letters. */
import type { Letters, Stamped } from './stamped';

type Text = Extract<Stamped, { kind: 'text' }>;
const SIGNS: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};
const safe = (text: string): string => text.replaceAll(/[&<>"]/gu, (sign) => SIGNS[sign] ?? sign);
/** Letters are at most about so wide for their size, and there is room for all of them. */
const WIDEST = 1.4;

function pieceOf({ text, look, lines, drop }: Letters, shade: (color: string) => string): string {
  const attrs = {
    dy: String(drop),
    'font-family': look['font-family'],
    'font-size': look['font-size'],
    'font-weight': look['font-weight'],
    'font-style': look['font-style'],
    'letter-spacing': look['letter-spacing'],
    fill: shade(look.fill),
    'fill-opacity': look['fill-opacity'],
    'text-decoration': lines ?? 'none',
  };
  const written = Object.entries(attrs).map(([name, value]) => `${name}="${safe(value)}"`);
  return `<tspan ${written.join(' ')}>${safe(text)}</tspan>`;
}

export function letteredPicture(
  { x, y, anchor, pieces, style = '' }: Text,
  shade: (color: string) => string,
  page: Document,
): Pick<Extract<Stamped, { kind: 'image' }>, 'href' | 'box'> {
  const size = Math.max(...pieces.map(({ look }) => realOf(look['font-size'])));
  const wide = pieces.reduce(
    (sum, { text, look }) =>
      sum + text.length * (realOf(look['font-size']) * WIDEST + realOf(look['letter-spacing'])),
    2 * size,
  );
  const left = { start: x - size, middle: x - wide / 2, end: x - wide + size }[
    anchor === 'middle' || anchor === 'end' ? anchor : 'start'
  ];
  const box = [left, y - 2 * size, wide, 3.5 * size] as const;
  const text = `<text x="${String(x)}" y="${String(y)}" text-anchor="${safe(anchor)}" xml:space="preserve" style="${safe(style)}">${pieces.map((piece) => pieceOf(piece, shade)).join('')}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(box[2])}" height="${String(box[3])}" viewBox="${box.join(' ')}"><style>${facesFor(page, text)}</style>${text}</svg>`;
  return { href: `data:image/svg+xml,${encodeURIComponent(svg)}`, box };
}
