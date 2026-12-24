/** How a line leads from one screen to the next, in a file. diagrams.net keeps the word, which is our own. */
import { PASSAGE_SIDES, PASSAGE_TIME, PASSAGES, soundTime, type Passage } from '../passage';
import { numberOf, type Find } from './find';
import { number, oneOf, partsOf, type Read } from './values';

const PASSAGE = 'meguriPassage';

/** The kind, the time and the side, such as `push 300 left`. */
export function passageOf(find: Find): Passage | undefined {
  const [kind, time, from] = find(PASSAGE)?.trim().split(/\s+/u) ?? [];
  const as = PASSAGES.find((one) => one === kind);
  return (
    as && {
      as,
      side: PASSAGE_SIDES.find((one) => one === from),
      time: soundTime(numberOf(time, PASSAGE_TIME)),
    }
  );
}
export const passageIn = (passage: Passage | undefined): Record<string, string | undefined> => ({
  [PASSAGE]: passage && [passage.as, passage.time, passage.side ?? ''].join(' ').trim(),
});
export const readPassage: Read<Passage> = (value, at) => {
  const { need, get } = partsOf(value, at);
  return {
    as: need('as', oneOf(...PASSAGES)),
    side: get('side', oneOf(...PASSAGE_SIDES), undefined),
    time: soundTime(get('time', number, PASSAGE_TIME)),
  };
};
