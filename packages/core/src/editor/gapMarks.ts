/** The ways between two things over the drawing, with their lengths. */
import type { Gap } from '../canvas/gaps';
import { between, type Box, type Point } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';

/** How long something is, on a sign with its middle there. */
export function numberMarks(at: Point, length: number): Mark[] {
  const said = String(tidy(length));
  const width = said.length * 7 + 10;
  return [
    mark('rect', {
      x: at.x - width / 2,
      y: at.y - 9,
      width,
      height: 18,
      rx: 4,
      'data-part': 'length',
    }),
    mark('text', { x: at.x, y: at.y + 4, 'data-part': 'number' }, [said]),
  ];
}

/** What is measured to, and the ways there. */
export type Gaps = { readonly to: Box; readonly all: readonly Gap[] };

export function gapMarks({ to, all }: Gaps, view: View): Mark[] {
  const corner = toScreen(view, to);
  return [
    mark('rect', {
      x: corner.x,
      y: corner.y,
      width: to.width * view.scale,
      height: to.height * view.scale,
      'data-part': 'guide',
    }),
    ...wayMarks(all, view),
  ];
}
export function wayMarks(all: readonly Gap[], view: View): Mark[] {
  const lines = all.map(({ from, to: end }) => {
    const [a, b] = [toScreen(view, from), toScreen(view, end)];
    const d = `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    return mark('path', { d, 'data-part': 'guide' });
  });
  const labels = all.flatMap(({ from, to: end, length }) =>
    numberMarks(toScreen(view, between(from, end)), length),
  );
  // The numbers over all of the lines
  return [...lines, ...labels];
}
