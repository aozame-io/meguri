/** What lines do where they cross, in the style of a cell and in the form of our own. */
import { JUMP_SIZE, JUMPS, type Jump } from '../jump';
import { numberOf, type Find } from './find';
import { number, oneOf, partsOf, type Read } from './values';

export function jumpOf(find: Find): Jump | undefined {
  const as = JUMPS.find((one) => one === find('jumpStyle'));
  return as && { as, size: Math.max(0, numberOf(find('jumpSize'), JUMP_SIZE)) };
}
export const jumpIn = (jump: Jump | undefined): Record<string, string | undefined> => ({
  jumpStyle: jump?.as,
  jumpSize: jump === undefined ? undefined : String(jump.size),
});

export const readJump: Read<Jump> = (value, at) => {
  const { get, need } = partsOf(value, at);
  return { as: need('as', oneOf(...JUMPS)), size: get('size', number, JUMP_SIZE) };
};
