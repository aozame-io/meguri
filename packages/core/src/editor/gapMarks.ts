/** The ways between two things over the drawing, with their lengths. */
import type { Gap } from '../canvas/gaps';
import { between, type Box, type ScreenPoint } from '../canvas/geometry';
import { mark, tidy, type Mark } from '../canvas/marks';
import { toScreen, type View } from '../canvas/view';

/** How long something is, on a sign with its middle there. */
export const numberMarks = (at: ScreenPoint, length: number): Mark[] =>
  signMarks(at, String(tidy(length)));
/** The same for a few letters. */
function signMarks(at: ScreenPoint, said: string): Mark[] {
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

/** A few letters below what is dragged. */
export function saidBelow(box: Box | undefined, said: string | undefined, view: View): Mark[] {
  if (box === undefined || said === undefined) return [];
  const { x, y } = toScreen(view, { x: box.x + box.width / 2, y: box.y + box.height });
  return signMarks({ x, y: y + 18 }, said);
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
