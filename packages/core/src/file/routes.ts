/** How the style of a cell says which way a line takes, and the other way around. */
import { safeParse } from 'valibot';

import { ThingId } from '../brands';
import type { Line } from '../model';
import { isSlanted, type Apart, type Leaning, type Routed } from '../routing';
import { flag, numberOf, type Find } from './find';
import { motionIn, motionOf, readMotion } from './motions';
import { flag as isOn, list, number, partsOf, thingId, type Read } from './values';

/** Of our own: the line goes around the shapes in between. diagrams.net keeps it, and draws a line with right angles. */
const AROUND = 'meguriAround';
/** Older files and some of its own layouts take the way of a style away again. */
export const STRAIGHT = 'noEdgeStyle';

const ELBOW = 'elbowEdgeStyle';
const ENTITY = 'entityRelationEdgeStyle';
const ISOMETRIC = 'isometricEdgeStyle';
function leaningOf(find: Find): Leaning | undefined {
  const style = find('edgeStyle');
  if (style === ENTITY) return 'entity';
  const isDown = find('elbow') === 'vertical';
  if (style === ISOMETRIC) return isDown ? 'isometricDown' : 'isometric';
  if (style !== ELBOW) return undefined;
  return isDown ? 'down' : 'across';
}
const FROM = 'sourcePerimeterSpacing';
const TO = 'targetPerimeterSpacing';
const UPRIGHT = 'orthogonal';
export const readApart: Read<Apart> = (value, at) => {
  const { need } = partsOf(value, at);
  return { from: need('from', number), to: need('to', number) };
};
const FOLLOWS = 'followTerminals';
const TIES = 'ties';
const LANES = 'meguriLanes';
const SHIFTS = 'meguriShifts';
/** A shift larger than this is none that a line was given here. */
const MOST_SHIFT = 200;
const numbersIn = (said: string | undefined): number[] | undefined => {
  const all = said?.split(' ').map(Number);
  return all?.every((one) => Math.abs(one) <= MOST_SHIFT) === true ? all : undefined;
};
type Tied = Pick<Routed, 'follows' | 'ties' | 'lanes' | 'motion' | 'shifts'>;
export const readTied: Read<Tied> = (value, at) => {
  const { get } = partsOf(value, at);
  return {
    follows: get('follows', isOn, undefined),
    ties: get('ties', list(thingId), undefined),
    lanes: get('lanes', list(number), undefined),
    motion: get('motion', readMotion, undefined),
    shifts: get('shifts', list(number), undefined),
  };
};
function tiedOf(find: Find): Tied {
  const ids = (find(TIES) ?? '').split(',').flatMap((id) => {
    const found = safeParse(ThingId, id.trim());
    return found.success && found.output !== '' ? [found.output] : [];
  });
  const lanes = find(LANES)?.split(' ').map(Number) ?? [];
  const motion = motionOf(find);
  const shifts = numbersIn(find(SHIFTS));
  const isSound = lanes.length === ids.length && lanes.every((lane) => Number.isFinite(lane));
  return {
    ...(flag(find(FOLLOWS)) ? { follows: true } : {}),
    ...(ids.length === 0 ? {} : { ties: ids }),
    ...(ids.length > 0 && isSound ? { lanes } : {}),
    ...(motion === undefined ? {} : { motion }),
    ...(shifts === undefined ? {} : { shifts }),
  };
}
function endingOf(find: Find): Pick<Routed, 'apart' | 'upright'> {
  const [from, to] = [numberOf(find(FROM), 0), numberOf(find(TO), 0)];
  return {
    ...(from === 0 && to === 0 ? {} : { apart: { from, to } }),
    ...(flag(find(UPRIGHT)) ? { upright: true } : {}),
  };
}
export function routeIn(find: Find): Routed {
  const style = find('edgeStyle') ?? 'none';
  const ends = { ...endingOf(find), ...tiedOf(find) };
  if (style === '' || style === 'none' || flag(find(STRAIGHT)))
    return { route: 'straight', ...ends };
  const leans = leaningOf(find);
  return {
    route: flag(find(AROUND)) ? 'around' : 'orthogonal',
    ...(leans === undefined ? {} : { leans }),
    ...ends,
  };
}
function styleOf({ route, leans }: Line): string {
  if (route === 'straight') return 'none';
  if (leans === undefined) return 'orthogonalEdgeStyle';
  if (leans === 'entity') return ENTITY;
  return isSlanted(leans) ? ISOMETRIC : ELBOW;
}
const spacing = (by = 0): string | undefined => (by === 0 ? undefined : String(by));
export function routeAs(line: Line): Record<string, string | undefined> {
  const { route, leans, apart, upright, follows, ties, lanes, motion, shifts } = line;
  const turns = leans === undefined || leans === 'entity' ? undefined : leans;
  const isDown = turns === 'down' || turns === 'isometricDown';
  return {
    edgeStyle: styleOf(line),
    elbow: turns === undefined ? undefined : isDown ? 'vertical' : 'horizontal',
    [AROUND]: route === 'around' ? '1' : undefined,
    [FROM]: spacing(apart?.from),
    [TO]: spacing(apart?.to),
    [UPRIGHT]: upright === true ? '1' : undefined,
    [FOLLOWS]: follows === true ? '1' : undefined,
    [TIES]: ties?.join(','),
    [LANES]: lanes?.join(' '),
    [SHIFTS]: shifts?.join(' '),
    ...motionIn(motion),
  };
}
