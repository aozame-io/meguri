/** What begins something while the screens are tried, what shapes do then, and when, in a file. diagrams.net keeps the words, which are our own. */
import type { ThingId } from '../brands';
import {
  CHECKS,
  CUES,
  DEEDS,
  FILM_ACTS,
  HAND_CUES,
  LONGEST_FILM,
  soundMoment,
  soundWait,
  WAIT_TIME,
  type Check,
  type Deed,
  type FilmAct,
  type Trigger,
  type Worth,
} from '../trigger';
import { heard, numberOf, said, type Find } from './find';
import {
  idIn,
  modeId,
  number,
  oneOf,
  partsOf,
  string,
  styleId,
  thingId,
  type Read,
} from './values';

const DEED = 'meguriDeeds';

/** The kind, and the key or the time: `key Enter`, `wait 800`, `moment 1000`. */
export function triggerOf(text: string | undefined): Trigger | undefined {
  const [kind, more] = text?.trim().split(/\s+/u) ?? [];
  if (kind === 'key') {
    const key = heard(more) ?? '';
    return key === '' ? undefined : { on: 'key', key };
  }
  if (kind === 'wait') return { on: 'wait', time: soundWait(numberOf(more, WAIT_TIME)) };
  if (kind === 'moment') return { on: 'moment', time: soundMoment(numberOf(more, 0)) };
  if (kind === 'end') return { on: 'end' };
  const on = HAND_CUES.find((one) => one === kind);
  return on && { on };
}
export const triggerIn = (trigger: Trigger | undefined): string | undefined => {
  if (trigger?.on === 'key') return `key ${said(trigger.key) ?? ''}`;
  if (trigger?.on === 'wait' || trigger?.on === 'moment')
    return `${trigger.on} ${String(trigger.time)}`;
  return trigger?.on;
};

/** A letter for the kind goes before it: `n5`, `b1`, `sHello`. */
const worthIn = (worth: Worth): string => {
  if (typeof worth === 'boolean') return worth ? 'b1' : 'b0';
  return typeof worth === 'number' ? `n${String(worth)}` : `s${said(worth) ?? ''}`;
};
function worthOf(text = ''): Worth | undefined {
  const rest = text.slice(1);
  if (text.startsWith('b')) return rest === '1';
  if (text.startsWith('s')) return heard(rest);
  const value = numberOf(rest, Number.NaN);
  return text.startsWith('n') && !Number.isNaN(value) ? value : undefined;
}
/** The style, how, and what it is compared with: `count more n3`. A whole condition goes after `if`. */
export function checkOf(text: string | undefined): Check | undefined {
  const [name, word, value] = text?.trim().split(/\s+/u) ?? [];
  // Two words, where a comparison has three
  if (name === 'if' && value === undefined) {
    const term = heard(word) ?? '';
    return term === '' ? undefined : { term };
  }
  const [style, how, than] = [
    heard(name) ?? '',
    CHECKS.find((one) => one === word),
    worthOf(value),
  ];
  return style === '' || how === undefined || than === undefined
    ? undefined
    : { style: styleId(style, 'a style'), how, than };
}
export const checkIn = (check: Check | undefined): string | undefined =>
  check &&
  ('term' in check
    ? `if ${said(check.term) ?? ''}`
    : [said(check.style), check.how, worthIn(check.than)].join(' '));

type Does = Deed extends infer One
  ? One extends Deed
    ? Omit<One, 'trigger' | 'when'>
    : never
  : never;
const soundBy = (time: number): number =>
  Math.min(LONGEST_FILM, Math.max(-LONGEST_FILM, Math.round(time)));
/** What is done, how far, and the video if it is a certain one. */
function filmAct(how: FilmAct['how'], time: number, film: ThingId | undefined): FilmAct {
  return {
    does: 'film',
    how,
    ...(how === 'to' ? { time: soundMoment(time) } : {}),
    ...(how === 'by' ? { time: soundBy(time) } : {}),
    ...(film === undefined || film === '' ? {} : { film }),
  };
}
function doesOf(text: string): Does | undefined {
  const [does, name, value, more] = text.trim().split(/\s+/u);
  if (does === 'film') {
    const how = FILM_ACTS.find((one) => one === name);
    return how && filmAct(how, numberOf(value, 0), idIn(heard(more)));
  }
  if (does === 'back') return { does };
  const named = heard(name) ?? '';
  if (does === 'mode') return { does, mode: named === '' ? undefined : modeId(named, 'a mode') };
  if (named === '') return undefined;
  const style = styleId(named, 'a style');
  if (does === 'turn') return { does, style };
  if (does === 'work') {
    const term = heard(value) ?? '';
    return term === '' ? undefined : { does, style, term };
  }
  const worth = worthOf(value);
  if (does === 'add') return typeof worth === 'number' ? { does, style, by: worth } : undefined;
  return does === 'set' && worth !== undefined ? { does, style, to: worth } : undefined;
}
function doesIn(deed: Deed): string {
  if (deed.does === 'back') return 'back';
  if (deed.does === 'film')
    return `film ${deed.how} ${String(deed.time ?? 0)} ${said(deed.film) ?? ''}`.trim();
  if (deed.does === 'mode') return `mode ${said(deed.mode) ?? ''}`.trim();
  const words = [deed.does, said(deed.style)];
  if (deed.does === 'set') words.push(worthIn(deed.to));
  if (deed.does === 'work') words.push(said(deed.term));
  if (deed.does === 'add') words.push(worthIn(deed.by));
  return words.join(' ');
}
/** One after the other with commas between them: what it does, what begins it after `@`, and when after `?`. */
export function deedsOf(find: Find): { readonly deeds?: readonly Deed[] } {
  const deeds = (find(DEED)?.split(',') ?? []).flatMap((text): Deed[] => {
    const [rest = '', condition] = text.split('?');
    const [first = '', cue] = rest.split('@');
    const [does, trigger, when] = [doesOf(first), triggerOf(cue), checkOf(condition)];
    if (does === undefined) return [];
    return [
      {
        ...does,
        ...(trigger === undefined ? {} : { trigger }),
        ...(when === undefined ? {} : { when }),
      },
    ];
  });
  return deeds.length === 0 ? {} : { deeds };
}
const deedIn = (deed: Deed): string =>
  [
    doesIn(deed),
    ...(deed.trigger === undefined ? [] : [`@ ${triggerIn(deed.trigger) ?? ''}`]),
    ...(deed.when === undefined ? [] : [`? ${checkIn(deed.when) ?? ''}`]),
  ].join(' ');
export const deedsIn = (
  deeds: readonly Deed[] | undefined,
): Record<string, string | undefined> => ({
  [DEED]: deeds === undefined || deeds.length === 0 ? undefined : deeds.map(deedIn).join(','),
});

export const readTrigger: Read<Trigger> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const on = need('on', oneOf(...CUES));
  if (on === 'key') return { on, key: need('key', string) };
  if (on === 'moment') return { on, time: soundMoment(get('time', number, 0)) };
  return on === 'wait' ? { on, time: soundWait(get('time', number, WAIT_TIME)) } : { on };
};
const readWorth: Read<Worth> = (value, at) =>
  typeof value === 'number' || typeof value === 'boolean' ? value : string(value, at);
export const readCheck: Read<Check> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const term = get('term', string, undefined);
  if (term !== undefined) return { term };
  return {
    style: need('style', styleId),
    how: need('how', oneOf(...CHECKS)),
    than: need('than', readWorth),
  };
};
export const readDeed: Read<Deed> = (value, at) => {
  const { need, get } = partsOf(value, at);
  const [trigger, when] = [
    get('trigger', readTrigger, undefined),
    get('when', readCheck, undefined),
  ];
  const own = {
    ...(trigger === undefined ? {} : { trigger }),
    ...(when === undefined ? {} : { when }),
  };
  const does = need('does', oneOf(...DEEDS));
  if (does === 'back') return { ...own, does };
  if (does === 'mode') return { ...own, does, mode: get('mode', modeId, undefined) };
  if (does === 'film') {
    const how = need('how', oneOf(...FILM_ACTS));
    return { ...own, ...filmAct(how, get('time', number, 0), get('film', thingId, undefined)) };
  }
  const style = need('style', styleId);
  if (does === 'turn') return { ...own, does, style };
  if (does === 'work') return { ...own, does, style, term: need('term', string) };
  return does === 'add'
    ? { ...own, does, style, by: need('by', number) }
    : { ...own, does, style, to: need('to', readWorth) };
};
