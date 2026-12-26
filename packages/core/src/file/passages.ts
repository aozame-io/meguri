/** How a line leads from one screen to the next, in a file. diagrams.net keeps the words, which are our own. */
import type { Line } from '../model';
import {
  PASSAGE_EASES,
  PASSAGE_PLACES,
  PASSAGE_TIME,
  PASSAGES,
  soundTime,
  type Passage,
} from '../passage';
import type { Check, Trigger } from '../trigger';
import { colorOf } from './color';
import { checkIn, checkOf, triggerIn, triggerOf } from './deeds';
import { numberOf, type Find } from './find';
import { color, flag, number, oneOf, partsOf, type Read } from './values';

const PASSAGE = 'meguriPassage';
const EASE = 'meguriEase';
const SHADE = 'meguriShade';
const KEEPS = 'meguriKeeps';
const TRIGGER = 'meguriTrigger';
const WHEN = 'meguriWhen';
type Words = Record<string, string | undefined>;

/** The kind, the time and the side, such as `push 300 left`. */
function passageOf(find: Find): Passage | undefined {
  const [kind, time, from] = find(PASSAGE)?.trim().split(/\s+/u) ?? [];
  const as = PASSAGES.find((one) => one === kind);
  if (as === undefined) return undefined;
  const ease = PASSAGE_EASES.find((one) => one === find(EASE));
  const shade = find(SHADE) === 'none' ? 'none' : colorOf(find(SHADE));
  return {
    as,
    side: PASSAGE_PLACES.find((one) => one === from),
    time: soundTime(numberOf(time, PASSAGE_TIME)),
    ...(ease === undefined ? {} : { ease }),
    ...(shade === undefined ? {} : { shade }),
    ...(find(KEEPS) === '1' ? { keeps: true } : {}),
  };
}
export function leadingOf(find: Find): {
  readonly passage: Passage | undefined;
  readonly trigger?: Trigger;
  readonly when?: Check;
} {
  const [trigger, when] = [triggerOf(find(TRIGGER)), checkOf(find(WHEN))];
  return {
    passage: passageOf(find),
    ...(trigger === undefined ? {} : { trigger }),
    ...(when === undefined ? {} : { when }),
  };
}
export const leadingIn = ({
  passage,
  trigger,
  when,
}: Pick<Line, 'passage' | 'trigger' | 'when'>): Words => ({
  [PASSAGE]: passage && [passage.as, passage.time, passage.side ?? ''].join(' ').trim(),
  [EASE]: passage?.ease,
  [SHADE]: passage?.shade,
  [KEEPS]: passage?.keeps === true ? '1' : undefined,
  [TRIGGER]: triggerIn(trigger),
  [WHEN]: checkIn(when),
});
const shade: Read<string> = (value, at) => (value === 'none' ? value : color(value, at));
export const readPassage: Read<Passage> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const [ease, over, keeps] = [
    get('ease', oneOf(...PASSAGE_EASES), undefined),
    get('shade', shade, undefined),
    get('keeps', flag, false),
  ];
  return {
    as: need('as', oneOf(...PASSAGES)),
    side: get('side', oneOf(...PASSAGE_PLACES), undefined),
    time: soundTime(get('time', number, PASSAGE_TIME)),
    ...(ease === undefined ? {} : { ease }),
    ...(over === undefined ? {} : { shade: over }),
    ...(keeps ? { keeps } : {}),
  };
};
