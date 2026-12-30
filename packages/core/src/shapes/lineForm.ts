/** The line of a shape as a filled form, with its dashes, on the side of the edge where it lies. */
import type { Look } from '../look';
import { combined } from './combine';
import { pathOfWay, type Way } from './knots';
import { dashedWays, ringed, ringsOfWay } from './parting';
import { strokeForm } from './stroking';

export function lineForm(
  way: Way,
  { strokeWidth, dash, dashStays, border }: Look,
): Way | undefined {
  const place = way.closed ? border?.place : undefined;
  const line = { ...border, width: place === undefined ? strokeWidth : strokeWidth * 2 };
  const by = dashStays === true ? 1 : Math.max(1, strokeWidth);
  const parts = dashedWays(
    way,
    dash.map((length) => length * by),
  );
  const forms = parts.length > 1 && dash.length > 0 ? parts : [way];
  const whole = ringed(
    forms.flatMap((part) => {
      const form = strokeForm(part, line);
      return form === undefined ? [] : ringsOfWay(form);
    }),
  );
  if (whole === undefined || place === undefined) return whole;
  return combined(
    [pathOfWay(whole), pathOfWay(way)],
    place === 'inside' ? 'intersect' : 'subtract',
  );
}
