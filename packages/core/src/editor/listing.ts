/** What keys and buttons make of the lines of a text while it is typed: points of a list, or none. */
import { deeper, isInList, linesIn, type LineLook } from '../lists';
import { plain, type RichText } from '../model';
import type { Span } from './letterDom';

/** A text as it stands in the field, with the letters that are chosen. */
export type Written = {
  readonly text: RichText;
  /** What the lines are, also while there is no letter to say so. */
  readonly looks: readonly LineLook[];
  readonly at: Span;
};
type Looks = readonly LineLook[];

const chosenLines = ({ text, at }: Written): [number, number] => linesIn(plain(text), at);
/** What the chosen lines are. */
export function looksChosen(written: Written): Looks {
  const [from, to] = chosenLines(written);
  return written.looks.slice(from, to + 1);
}
/** Something else made of the chosen lines. */
export function relined(written: Written, change: (look: LineLook) => LineLook): Looks {
  const [from, to] = chosenLines(written);
  return written.looks.map((one, i) => (i >= from && i <= to ? change(one) : one));
}

/** The line that the typing is in. */
function lineNow({ text, looks, at: [from, to] }: Written) {
  if (from !== to) return undefined;
  const all = plain(text);
  const [line] = linesIn(all, [from, to]);
  const isStart = from === 0 || all[from - 1] === '\n';
  return { look: looks[line] ?? {}, isStart, isEmpty: all.split('\n')[line] === '' };
}
/** The line without its sign, where the typing is at its start. */
export function unlisted(written: Written): Looks | undefined {
  const here = lineNow(written);
  return here?.isStart === true && isInList(here.look) ? relined(written, () => ({})) : undefined;
}
/** Enter in an empty point ends the list, or goes on with the one around it. */
export function endedList(written: Written): Looks | undefined {
  const here = lineNow(written);
  if (here?.isEmpty !== true || here.look.list === undefined) return undefined;
  const isInner = (here.look.depth ?? 0) > 0;
  return relined(written, (look) => (isInner ? deeper(look, -1) : {}));
}
/** A line that goes on below a point, without a sign of its own. */
export const goneOn = (written: Written): Looks =>
  relined(written, ({ list, depth = 0 }) =>
    list === undefined ? { depth } : { depth: depth + 1 },
  );
