import { answered } from '../designs/later';
/** Puts a page in order after an edit: tables, stacks, laid out containers, forms, and what is held to the sides of its container. */
import type { Measure } from '../draw/text';
import { filled } from '../form/paper';
import type { Page } from '../model';
import { anchored } from './anchors';
import { tiesSized } from './bundling';
import { draftsNamed } from './drafts';
import { mindsKept } from './minds';
import { ordered } from './ordering';
import { plansKept } from './planning';
import { stacked } from './stacking';
import { tidied } from './tableGrid';

/** One may change the other: a stack that is pulled wide by its container changes what lies in it. */
const MOST = 8;
/** `base` is the page before the first of several edits that are one step. */
export function settled(before: Page, edited: Page, measure: Measure, base = before): Page {
  const after = draftsNamed(before, edited);
  let last = before;
  let now = ordered(
    before,
    stacked(
      before,
      filled(
        tidied(
          before,
          tiesSized(before, mindsKept(before, plansKept(before, after, measure), measure)),
        ),
      ),
      measure,
    ),
  );
  // oxlint-disable-next-line no-restricted-syntax -- settles again until nothing changes
  for (let i = 0; i < MOST && now !== last; i += 1) {
    const next = anchored(i === 0 ? base : last, last, now);
    if (next === now) break;
    last = now;
    now = ordered(last, stacked(last, tidied(last, next), measure));
  }
  // Its lines go to where the rows are in the end
  return answered(now);
}
