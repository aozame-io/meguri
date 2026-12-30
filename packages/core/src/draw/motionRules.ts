/** The motion of a shape as an animation of CSS: one for each property, as each has times of its own. */
import { tidy } from '../canvas/marks';
import { easeRule, type Ease } from '../ease';
import type { Shape } from '../model';
import { valueAt, type Motion, type MotionKey, type MotionWay } from '../motion';
import { FLAT, tiltRule, type Tilt } from '../tilt';

/** A property, with the ways that it says and how it says them. */
type Property = {
  readonly name: string;
  readonly ways: readonly MotionWay[];
  readonly said: (...values: readonly number[]) => string;
};
const px = (value: number | undefined): string => `${String(tidy(value ?? 0))}px`;
const plain = (value: number | undefined): string => String(tidy(value ?? 0));
const propertiesOf = (opacity: number, tilt: Tilt): readonly Property[] => [
  { name: 'translate', ways: ['x', 'y'], said: (x, y) => `${px(x)} ${px(y)}` },
  { name: 'scale', ways: ['scale'], said: plain },
  { name: 'rotate', ways: ['turn'], said: (turn) => `${plain(turn)}deg` },
  { name: 'opacity', ways: ['opacity'], said: (value = 1) => plain(value * opacity) },
  {
    name: 'transform',
    ways: ['tiltX', 'tiltY', 'depth'],
    said: (x = 0, y = 0, depth = 0) =>
      tiltRule({ ...tilt, x: tilt.x + x, y: tilt.y + y, depth: tilt.depth + depth }, true),
  },
];

/** So many steps stand for a way that no curve of CSS says. */
const STEPS = 20;
const timesOf = (keys: readonly MotionKey[] | undefined): string =>
  JSON.stringify(keys?.map(({ at, ease = 'out' }, i) => [at, i === 0 ? '' : ease]));

type Frame = { readonly at: number; readonly ease: Ease | undefined };
/** When there is something to say, and how it goes on from there to the next. */
function framesOf({ length, keys }: Motion, ways: readonly MotionWay[]): readonly Frame[] {
  const rows = ways.flatMap((way) => (keys[way] === undefined ? [] : [keys[way]]));
  const [first = [], ...others] = rows;
  // Both ways of one property have one curve in CSS
  if (others.some((row) => timesOf(row) !== timesOf(first)))
    return Array.from({ length: STEPS + 1 }, (_, i) => ({
      at: (length * i) / STEPS,
      ease: 'even',
    }));
  const frames = first.map(({ at }, i): Frame => {
    const next = first[i + 1];
    return { at, ease: next && (next.ease ?? 'out') };
  });
  // Before the first and after the last it stays as it is
  const [start, end] = [frames[0], frames.at(-1)];
  return [
    ...(start === undefined || start.at === 0 ? [] : [{ at: 0, ease: undefined }]),
    ...frames,
    ...(end === undefined || end.at === length ? [] : [{ at: length, ease: undefined }]),
  ];
}

const wordOf = ({ name = '' }: Shape): string =>
  name
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z\d]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '') || 'motion';

/** What the element says of its motion, and the blocks that this names. */
export function motionAs(
  motion: Motion,
  { word, opacity, tilt = FLAT }: { word: string; opacity: number; tilt?: Tilt | undefined },
): { rule: string; blocks: readonly string[] } {
  const { length, again } = motion;
  const moving = propertiesOf(opacity, tilt).filter(({ ways }) =>
    ways.some((way) => motion.keys[way] !== undefined),
  );
  if (moving.length === 0) return { rule: '', blocks: [] };
  const how = again === undefined ? 'both' : `infinite${again === 'back' ? ' alternate' : ''} both`;
  const rule = moving
    .map(({ name }) => `${word}-${name} ${String(tidy(length / 1000))}s ${how}`)
    .join(', ');
  const blocks = moving.map(({ name, ways, said }) => {
    const rows = framesOf(motion, ways).map(({ at, ease }) => {
      const values = ways.map((way) => valueAt(way, motion.keys[way], at));
      const speed = ease === undefined ? '' : ` animation-timing-function: ${easeRule(ease)};`;
      return `  ${plain((at / length) * 100)}% { ${name}: ${said(...values)};${speed} }`;
    });
    return [`@keyframes ${word}-${name} {`, ...rows, '}'].join('\n');
  });
  return { rule: `animation: ${rule}`, blocks };
}
/** The rule for the element, and the blocks that belong beside it. Nothing for what does not move. */
export function motionRules(shape: Shape): string {
  const { motion, look } = shape;
  if (motion === undefined) return '';
  const word = /^\d/u.test(wordOf(shape)) ? `motion-${wordOf(shape)}` : wordOf(shape);
  const { rule, blocks } = motionAs(motion, { word, opacity: look.opacity, tilt: shape.tilt });
  return rule === '' ? '' : [`${rule};`, ...blocks].join('\n');
}
