/** How a screen comes that a new line leads to. */
import { boundsOf, type Scene } from '../draw/scene';
import type { Line, Shape } from '../model';
import { PASSAGE_TIME } from '../passage';
import { around } from '../shapes/place';
import { isFrame } from './frames';

/** The frame that a thing is, or that it stands in. */
function frameOf({ family }: Scene, id: string | undefined): Shape | undefined {
  const thing = family.byId.get(id ?? '');
  if (thing === undefined) return undefined;
  return [thing, ...around(family, thing)].find((one): one is Shape => isFrame(family, one));
}

/** A frame with less than this of the height of a screen is no screen of its own: a phone beside a tablet has more. */
const LOW = 2 / 3;
/** A line from a screen to something much lower is for a dialog or a sheet, and that comes on top of the screen. */
export function withPassage(scene: Scene, line: Line): Line {
  const [from, to] = [frameOf(scene, line.from.thing), frameOf(scene, line.to.thing)];
  if (from === undefined || to === undefined || from === to || from.clips !== true) return line;
  const [screen, box] = [boundsOf(scene, from.id), boundsOf(scene, to.id)];
  const isLow =
    screen !== undefined &&
    box !== undefined &&
    box.width <= screen.width &&
    box.height < screen.height * LOW;
  return isLow ? { ...line, passage: { as: 'over', time: PASSAGE_TIME } } : line;
}
