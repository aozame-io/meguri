/** What is done by chance to the editor, and how. */
import type { Told } from './toldEditor';

export type Chance = {
  /** One of them; nothing where there is none. */
  readonly pick: <T>(all: readonly T[]) => T | undefined;
  readonly number: (from: number, to: number) => number;
};
export type Doing = (told: Told, chance: Chance) => unknown;

/** With more on the page than this, nothing is put to it: the test would only become slow. */
const MOST = 60;

export const isYes = ({ number }: Chance): boolean => number(0, 1) === 1;
export const point = ({ number }: Chance) => ({ x: number(-10, 60) * 10, y: number(-10, 60) * 10 });
export const by = (chance: Chance): 1 | -1 => (isYes(chance) ? 1 : -1);
export const idIn = ({ things }: Told, { pick }: Chance): string => pick(things())?.id ?? '';
export const roomy = ({ things }: Told): boolean => things().length < MOST;
