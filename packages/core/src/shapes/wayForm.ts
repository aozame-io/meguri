/**
 * A form that goes along points, as one that a `.drawio` file can say: the name of the shape holds its outline. So it is
 * drawn like any other here, and looks the same in diagrams.net, which knows nothing of the points.
 */
import { tidy } from '../canvas/marks';
import { el } from '../file/xml';
import { pathOfWay, sizedWay, type Way } from './knots';
import { stencilOf } from './stencil';

/** The outline is written for a shape of this size, and pulled to that of the shape. */
const SIZE = 100;
const numbered = (value: number): string => String(tidy(value));

export function nameOfWay(way: Way): string {
  const moves = pathOfWay(sizedWay(way, SIZE, SIZE)).map((move) => {
    if (move.by === 'close') return el('close', {});
    const to = { x: numbered(move.to.x), y: numbered(move.to.y) };
    if (move.by !== 'curve') return el(move.by === 'jump' ? 'move' : 'line', to);
    const { one, two } = move;
    return el('curve', {
      x1: numbered(one.x),
      y1: numbered(one.y),
      x2: numbered(two.x),
      y2: numbered(two.y),
      x3: to.x,
      y3: to.y,
    });
  });
  const size = String(SIZE);
  return stencilOf(
    el('shape', { w: size, h: size, aspect: 'variable', strokewidth: 'inherit' }, [
      el('background', {}, [el('path', {}, moves)]),
      el('foreground', {}, [el('fillstroke', {})]),
    ]),
  );
}
