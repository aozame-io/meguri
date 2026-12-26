/** How things come up on a slide, in a file. In a `.drawio` file it is a word of our own in the style: `fade 2`. */
import { ENTRANCES, type Entrance } from '../entrance';
import type { Find } from './find';
import { number, oneOf, partsOf, type Read } from './values';

const ENTERS = 'meguriEnters';
/** A whole number from 1 on, whatever a file says. */
const soundTurn = (turn: number): number => Math.max(1, Math.round(turn));

export const readEntrance: Read<Entrance> = (value, at) => {
  const { need } = partsOf(value, at);
  return { turn: soundTurn(need('turn', number)), as: need('as', oneOf(...ENTRANCES)) };
};
export function entersOf(find: Find): { readonly enters?: Entrance } {
  const { way, turn } = /^(?<way>[a-z]+) (?<turn>\d{1,6})$/u.exec(find(ENTERS) ?? '')?.groups ?? {};
  const as = ENTRANCES.find((one) => one === way);
  return as === undefined ? {} : { enters: { turn: soundTurn(Number(turn)), as } };
}
export const entersIn = (enters: Entrance | undefined): Record<string, string | undefined> => ({
  [ENTERS]: enters && `${enters.as} ${String(enters.turn)}`,
});
