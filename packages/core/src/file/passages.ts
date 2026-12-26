/** How a line leads from one screen to the next, and what shapes do there, in a file. diagrams.net keeps the words, which are our own. */
import {
  PASSAGE_EASES,
  PASSAGE_PLACES,
  PASSAGE_TIME,
  PASSAGES,
  soundTime,
  type Passage,
} from '../passage';
import { CUES, DEEDS, HAND_CUES, soundWait, WAIT_TIME, type Deed, type Trigger } from '../trigger';
import { colorOf } from './color';
import { heard, numberOf, said, type Find } from './find';
import { color, flag, number, oneOf, partsOf, string, type Read } from './values';

const PASSAGE = 'meguriPassage';
const EASE = 'meguriEase';
const SHADE = 'meguriShade';
const KEEPS = 'meguriKeeps';
const TRIGGER = 'meguriTrigger';
const DEED = 'meguriDeeds';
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
/** The kind, and the key or the time: `key Enter`, `wait 800`. */
function triggerOf(text: string | undefined): Trigger | undefined {
  const [kind, more] = text?.trim().split(/\s+/u) ?? [];
  if (kind === 'key') {
    const key = heard(more) ?? '';
    return key === '' ? undefined : { on: 'key', key };
  }
  if (kind === 'wait') return { on: 'wait', time: soundWait(numberOf(more, WAIT_TIME)) };
  const on = HAND_CUES.find((one) => one === kind);
  return on && { on };
}
const triggerIn = (trigger: Trigger | undefined): string | undefined => {
  if (trigger?.on === 'key') return `key ${said(trigger.key) ?? ''}`;
  return trigger?.on === 'wait' ? `wait ${String(trigger.time)}` : trigger?.on;
};
export function leadingOf(find: Find): {
  readonly passage: Passage | undefined;
  readonly trigger?: Trigger;
} {
  const trigger = triggerOf(find(TRIGGER));
  return { passage: passageOf(find), ...(trigger === undefined ? {} : { trigger }) };
}
export const leadingIn = (passage: Passage | undefined, trigger: Trigger | undefined): Words => ({
  [PASSAGE]: passage && [passage.as, passage.time, passage.side ?? ''].join(' ').trim(),
  [EASE]: passage?.ease,
  [SHADE]: passage?.shade,
  [KEEPS]: passage?.keeps === true ? '1' : undefined,
  [TRIGGER]: triggerIn(trigger),
});
/** One after the other with commas between them: what it does, and what begins it. */
export function deedsOf(find: Find): { readonly deeds?: readonly Deed[] } {
  const deeds = (find(DEED)?.split(',') ?? []).flatMap((text): Deed[] => {
    const [word, ...rest] = text.trim().split(/\s+/u);
    const does = DEEDS.find((one) => one === word);
    const trigger = triggerOf(rest.join(' '));
    return does === undefined ? [] : [trigger === undefined ? { does } : { does, trigger }];
  });
  return deeds.length === 0 ? {} : { deeds };
}
export const deedsIn = (deeds: readonly Deed[] | undefined): Words => ({
  [DEED]:
    deeds === undefined || deeds.length === 0
      ? undefined
      : deeds.map(({ does, trigger }) => `${does} ${triggerIn(trigger) ?? ''}`.trim()).join(','),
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
export const readTrigger: Read<Trigger> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const on = need('on', oneOf(...CUES));
  if (on === 'key') return { on, key: need('key', string) };
  return on === 'wait' ? { on, time: soundWait(get('time', number, WAIT_TIME)) } : { on };
};
export const readDeed: Read<Deed> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const trigger = get('trigger', readTrigger, undefined);
  return { does: need('does', oneOf(...DEEDS)), ...(trigger === undefined ? {} : { trigger }) };
};
