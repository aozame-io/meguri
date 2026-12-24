/** The picture of a shape as marks. */
import type { Box } from '../canvas/geometry';
import { mark, type Mark } from '../canvas/marks';
import type { Size } from '../canvas/view';
import { wholeOf, type Pictured } from '../picture';

const ASPECTS = { whole: 'xMidYMid meet', cover: 'xMidYMid slice', stretch: 'none' } as const;
/** All of the picture in a box, whatever is cut off of it. */
export function wholePicture({ image = '', fit }: Pictured, box: Box): Mark {
  const aspect = ASPECTS[fit ?? 'whole'];
  // Chromium lets an SVG in an `image` fit itself into the box. It has to be told on its own to fill that
  const tells = fit === 'cover' && image.startsWith('data:image/svg') && !image.includes('#');
  return mark('image', {
    ...box,
    href: tells ? `${image}#svgView(preserveAspectRatio(xMidYMid slice))` : image,
    preserveAspectRatio: aspect,
  });
}

/** The picture in a shape of that size, or the part of it that is left. `edge`: the round form that it is cut to. */
export function pictureMarks(shown: Pictured, size: Size, edge?: string): Mark[] {
  const marks = inFrame(shown, size);
  if (marks.length === 0 || edge === undefined) return marks;
  // The same in every drawing with such a form
  const id = `meguri-edge-${edge.replaceAll(/[^\w-]+/gu, '_')}`;
  return [
    mark('clipPath', { id }, [mark('path', { d: edge })]),
    mark('g', { 'clip-path': `url(#${id})` }, marks),
  ];
}
function inFrame(shown: Pictured, size: Size): Mark[] {
  if (shown.image === undefined) return [];
  const box = { x: 0, y: 0, ...size };
  if (shown.crop === undefined) return [wholePicture(shown, box)];
  // What is outside of an inner `svg` is not seen, and this needs no id
  return [mark('svg', { ...size }, [wholePicture(shown, wholeOf(box, shown.crop))])];
}
