/** Which way a line takes from one end to the other. */
import type { ThingId } from './brands';
import type { Motion } from './motion';

/** `around` has right angles too, and goes around the shapes in between. */
type Route = 'straight' | 'orthogonal' | 'around';
/**
 * `across` and `down` say which way a line with right angles leaves and comes in. The others have slants: `entity` goes
 * straight out to the sides first, as between tables, and an isometric line has the slopes of such a drawing, of which
 * two ways are as good.
 */
export const LEANINGS = ['across', 'down', 'entity', 'isometric', 'isometricDown'] as const;
export type Leaning = (typeof LEANINGS)[number];
/** Whether the way of the line has slants, though it is not straight. */
export const isSlanted = (leans: Leaning | undefined): boolean =>
  leans !== undefined && leans !== 'across' && leans !== 'down';

/** How far a line stays away from what it goes from, and from what it goes to. */
export type Apart = { readonly from: number; readonly to: number };
export type Routed = {
  readonly route: Route;
  /** Left out, the shorter way. */
  readonly leans?: Leaning | undefined;
  readonly apart?: Apart | undefined;
  /** For a line that goes around shapes: how far each piece between its first and its last lies beside where it would, so that lines do not lie on each other. */
  readonly shifts?: readonly number[] | undefined;
  /** A straight line that meets the edges of both squarely, where they lie across from each other. */
  readonly upright?: boolean | undefined;
  /** Whether its corners go along when what it joins is moved. */
  readonly follows?: boolean | undefined;
  /** The ties that it runs through, from its start to its end. */
  readonly ties?: readonly ThingId[] | undefined;
  /** Which lane it has in each of them: the smaller number is further left, or higher. */
  readonly lanes?: readonly number[] | undefined;
  /** How it comes up or draws itself. Its place and its size are those of what it joins. */
  readonly motion?: Motion | undefined;
};
