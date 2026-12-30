/** What makes the look of a line between shapes: paints over its color, and lines as from a hand. */
import { isByHand } from '../border';
import type { Mark } from '../canvas/marks';
import { shownOf } from '../layered';
import type { DrawnArrow } from '../lines/arrows';
import type { Line, Look } from '../model';
import { combined } from '../shapes/combine';
import { waysOfPath } from '../shapes/dividing';
import { pathOfWay, type Way } from '../shapes/knots';
import { lineForm } from '../shapes/lineForm';
import type { Path } from '../shapes/path';
import { borderMarks, inkedHand, inkedWay, paintedIn, type Inked } from './borderMarks';

/** Only a plain line has them: the others are forms of their own. */
const hasOwn = ({ look, body }: Line): boolean =>
  look.border !== undefined && look.sketch === undefined && body === undefined;
const NOWHERE = { size: { width: 0, height: 0 }, radii: undefined };

/** The line itself, where no pen draws it. */
export const handWay = (line: Line, form: Path, d: string): Mark[] | undefined =>
  hasOwn(line) && isByHand(line.look.border)
    ? borderMarks({ form, d, ...NOWHERE }, line.look)
    : undefined;

const formOf = (form: Path, look: Look): Way | undefined => {
  const way = waysOfPath(form);
  return way && lineForm(way, look);
};
const unitedOf = (ways: readonly (Way | undefined)[]): Way | undefined => {
  const parts = ways.flatMap((way) => (way === undefined ? [] : [pathOfWay(way)]));
  return parts.length === 0 ? undefined : combined(parts, 'unite');
};
type Signs = readonly { readonly arrow: DrawnArrow; readonly isInked: boolean }[];
/** All that has the color of the line, with the signs at its ends. */
export function lineInk(line: Line, form: Path, arrows: Signs): Inked[] {
  const { look } = line;
  if (!hasOwn(line) || look.stroke === undefined || look.strokeWidth === 0) return [];
  const isHand = isByHand(look.border);
  const plain = { ...look, dash: [], border: undefined };
  const signs = arrows.flatMap(({ arrow, isInked }) => [
    formOf(arrow.path, plain),
    isInked ? waysOfPath(arrow.path) : undefined,
  ]);
  // To unite the thousands of grains of chalk would take minutes
  const united = unitedOf(isHand ? signs : [formOf(form, look), ...signs]);
  const forms = [isHand ? inkedHand(form, look) : undefined, united && inkedWay(united)];
  return forms.flatMap((one) => one ?? []);
}
export function linePaints(line: Line, form: Path, arrows: Signs): Mark[] {
  const paints = shownOf(line.look.border?.paints);
  return paints === undefined ? [] : paintedIn(paints, lineInk(line, form, arrows));
}
