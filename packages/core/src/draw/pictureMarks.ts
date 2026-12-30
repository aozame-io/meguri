/** The picture of a shape as marks. */
import type { Box, BoxOn, Unit } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { nameFor } from '../id';
import { pictureBox, wholeOf, type Pictured } from '../picture';
import { matrixFor } from '../tone';
import { svgRatio } from './svgRatio';

const ASPECTS = { whole: 'xMidYMid meet', cover: 'xMidYMid slice', stretch: 'none' } as const;
/** The box of that form around the middle of a window, just large enough to cover it. */
function covering({ width, height }: Size, ratio: number): Box {
  const [wide, high] = [Math.max(width, height * ratio), Math.max(height, width / ratio)];
  return { x: (width - wide) / 2, y: (height - high) / 2, width: wide, height: high };
}
/** All of the picture in a box, whatever is cut off of it. */
export function wholePicture<U extends Unit>(shown: Pictured, box: BoxOn<U>): Mark {
  const drawn = plainPicture(shown, box);
  if (shown.tone === undefined) return drawn;
  const values = matrixFor(shown.tone).join(' ');
  // The same in every drawing with such a tone
  const id = `meguri-tone-${values.replaceAll(/[^\w-]/gu, '_')}`;
  return mark('g', { filter: `url(#${id})` }, [
    mark('filter', { id, 'color-interpolation-filters': 'sRGB' }, [
      mark('feColorMatrix', { type: 'matrix', values }),
    ]),
    drawn,
  ]);
}
function plainPicture<U extends Unit>({ image = '', fit }: Pictured, box: BoxOn<U>): Mark {
  // Chromium and WebKit let an SVG fit itself into the box, whatever `slice` says. All of them stretch it when told to
  const ratio = fit === 'cover' && image.startsWith('data:image/svg') ? svgRatio(image) : undefined;
  if (ratio !== undefined && box.width > 0 && box.height > 0) {
    const all = { ...covering(box, ratio), href: image, preserveAspectRatio: 'none' };
    return mark('svg', { ...box }, [mark('image', all)]);
  }
  return mark('image', { ...box, href: image, preserveAspectRatio: ASPECTS[fit ?? 'whole'] });
}

/** The picture in a shape of that size, or the part of it that is left. `edge`: the round form that it is cut to. */
export function pictureMarks(shown: Pictured, size: Size, edge?: string): Mark[] {
  const marks = inFrame(shown, size);
  return marks.length === 0 || edge === undefined ? marks : cutTo(edge, marks);
}
/** Only what lies within that form is seen of the marks. */
export function cutTo(edge: string, marks: Mark[], rule?: 'evenodd'): Mark[] {
  // The same in every drawing with such a form. A line that a brush drew has a form of 100,000 letters
  const id = `meguri-edge-${nameFor(`${rule ?? ''} ${edge}`)}`;
  return [
    mark('clipPath', { id }, [mark('path', { d: edge, 'clip-rule': rule })]),
    mark('g', { 'clip-path': `url(#${id})` }, marks),
  ];
}
function inFrame(shown: Pictured, size: Size): Mark[] {
  if (shown.image === undefined) return [];
  const box = pictureBox(shown, size);
  if (shown.crop === undefined) return [wholePicture(shown, box)];
  // What is outside of an inner `svg` is not seen, and this needs no id
  return [
    mark('svg', shown.small === undefined ? { ...size } : { ...box }, [
      wholePicture(shown, wholeOf({ ...box, x: 0, y: 0 }, shown.crop)),
    ]),
  ];
}
