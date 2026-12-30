/** The CSS of one thing of a scene, with its colors written in one way. */
import type { ThingId } from '../brands';
import type { Scene } from '../draw/scene';
import { NO_STYLES, type Styles } from '../style';
import { withColorsIn, type ColorWay } from './colorWays';
import { cssOfLine, cssOfShape } from './css';

type Written = { readonly styles: Styles | undefined; readonly way: ColorWay };
/** Nothing for what is not there. */
export function cssIn(
  scene: Scene,
  id: ThingId,
  { styles = NO_STYLES, way }: Written,
): string | undefined {
  const around = { family: scene.family, styles };
  const [placed, line] = [scene.placed.get(id), scene.lines.get(id)];
  if (placed !== undefined) return withColorsIn(cssOfShape(placed, around), way);
  return line === undefined ? undefined : withColorsIn(cssOfLine(line.line, around), way);
}
