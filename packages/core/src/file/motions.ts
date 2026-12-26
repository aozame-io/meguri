/**
 * How shapes move by themselves, in a file. In a `.drawio` file it is a word of our own in the style:
 * `2000 loop|x 0:0 500:40:spring|opacity 0:1`.
 */
import { MOTION_AGAIN, MOTION_WAYS, soundMotion, type Motion, type MotionKey } from '../motion';
import { PASSAGE_EASES } from '../passage';
import type { Find } from './find';
import { list, number, oneOf, partsOf, wrong, type Read } from './values';

const MOTION = 'meguriMotion';

const readKey: Read<MotionKey> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    at: need('at', number),
    to: need('to', number),
    ease: get('ease', oneOf(...PASSAGE_EASES), undefined),
  };
};
export const readMotion: Read<Motion> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const keys = partsOf(
    need('keys', (one) => one),
    `${at}.keys`,
  );
  const found = MOTION_WAYS.map((way) => [way, keys.get(way, list(readKey), [])] as const);
  const motion = soundMotion({
    length: need('length', number),
    again: get('again', oneOf(...MOTION_AGAIN), undefined),
    keys: Object.fromEntries(found),
  });
  if (motion === undefined) throw wrong(`${at}.keys`, 'at least one key');
  return motion;
};

const keyOf = (word: string): MotionKey[] => {
  const [at, to, way] = word.split(':');
  const [time, value] = [Number(at), to === undefined || to === '' ? Number.NaN : Number(to)];
  if (!Number.isFinite(time) || !Number.isFinite(value)) return [];
  return [{ at: time, to: value, ease: PASSAGE_EASES.find((one) => one === way) }];
};
export function motionOf(find: Find): Motion | undefined {
  const [head = '', ...rows] = find(MOTION)?.split('|') ?? [];
  const [length, how] = head.trim().split(/\s+/u);
  const time = Number(length);
  if (length === undefined || length === '' || !Number.isFinite(time)) return undefined;
  const keys = rows.flatMap((row) => {
    const [name, ...words] = row.trim().split(/\s+/u);
    const way = MOTION_WAYS.find((one) => one === name);
    return way === undefined ? [] : [[way, words.flatMap(keyOf)] as const];
  });
  return soundMotion({
    length: time,
    again: MOTION_AGAIN.find((one) => one === how),
    keys: Object.fromEntries(keys),
  });
}
const keyAs = ({ at, to, ease }: MotionKey): string =>
  [at, to, ...(ease === undefined ? [] : [ease])].join(':');
export const motionIn = (motion: Motion | undefined): Record<string, string | undefined> => ({
  [MOTION]:
    motion &&
    [
      [motion.length, ...(motion.again === undefined ? [] : [motion.again])].join(' '),
      ...MOTION_WAYS.flatMap((way) => {
        const keys = motion.keys[way] ?? [];
        return keys.length === 0 ? [] : [[way, ...keys.map(keyAs)].join(' ')];
      }),
    ].join('|'),
});
