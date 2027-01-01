/** The colors of a mind map: one pair for the middle, and one for each branch, which all that comes from it has. */
import { Color, sure } from './brands';

type Pair = { readonly fill: Color; readonly stroke: Color };
const pair = (fill: `#${string}`, stroke: `#${string}`): Pair => ({
  fill: sure(Color, fill),
  stroke: sure(Color, stroke),
});
export const MIDDLE = pair('#fbf3c0', '#8a6d00');
/** For what comes from the middle, one after the other. */
export const BRANCHES: readonly [Pair, ...Pair[]] = [
  pair('#d6e8fb', '#1f5fbf'),
  pair('#d8f0dc', '#1e7a3c'),
  pair('#fdeccf', '#b45f06'),
  pair('#e6defa', '#6b3fc4'),
  pair('#fadcdf', '#c0303d'),
];
