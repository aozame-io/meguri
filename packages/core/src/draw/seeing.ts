/** What is seen of the things of a scene. */
import type { ThingId } from '../brands';
import type { Box } from '../canvas/geometry';
import { boundsOf } from './bounds';
import { cutBox, cutting, type Cutting } from './cutting';
import type { Colors } from './dark';
import { frosting } from './frosting';
import type { Scene } from './scene';
import { signsOf } from './sceneStep';
import { tiling } from './tiling';

type Seen = Omit<Scene, 'markOf' | 'marks' | 'colors'> & { readonly colors?: Colors | undefined };
/** What is seen of each thing: cut off by frames, and with what is seen through it. */
export function seenIn(laid: Seen, how: Cutting = {}): Scene['markOf'] {
  const signs = signsOf(laid);
  const { wholeOf, colors = 'light' } = laid;
  if (!signs.frosts) return signs.cuts ? cutting(laid, wholeOf, how) : wholeOf;
  const boxOf = (id: ThingId): Box | undefined => boundsOf(laid, id);
  const tiled = tiling(
    {
      ...laid,
      seenBoxOf: (id) => cutBox(laid, id, boxOf(id)),
      // What scrolls is in a pattern as it was drawn
      seenOf: signs.cuts ? cutting(laid, wholeOf) : wholeOf,
    },
    wholeOf,
  );
  const seenOf = signs.cuts ? cutting(laid, tiled, how) : tiled;
  const frosted = frosting({ ...laid, colors, boundsOf: boxOf, seenOf }, tiled, how);
  return signs.cuts ? cutting(laid, frosted, how) : frosted;
}
