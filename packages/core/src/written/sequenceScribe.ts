/** The text of a sequence diagram with all that was changed on the page. */
import type { Thing } from '../model';
import { familyOf, placeOf } from '../shapes/place';
import type { Keyed } from './keys';
import { freeName } from './saying';
import { scoreOf, type Known } from './score';
import { rescored } from './scoreScribe';
import { isPlayerName } from './scoreWords';
import type { Scope, Scribed } from './scribe';

/** `old` is what the text tells. */
export function scribedScore(
  text: string,
  { family, things }: Scope,
  old: Keyed,
  read: (text: string) => Keyed | undefined,
): Scribed | undefined {
  const before = familyOf(old.things);
  const boxes = new Map(
    old.things.flatMap((thing) => {
      const mark = old.marks.get(thing.id);
      return thing.kind === 'shape' && mark?.startsWith('player ') === true
        ? [[mark.slice('player '.length), placeOf(before, thing).box] as const]
        : [];
    }),
  );
  const taken = new Set<string>([...boxes.keys(), ...(text.match(/[\p{L}\p{N}_]+/gu) ?? [])]);
  const nameOf: Known['nameOf'] = (label) => {
    const name = freeName(label, taken, isPlayerName);
    taken.add(name);
    return name;
  };
  const byKey = new Map(old.things.map(({ id, told }) => [told?.key ?? '', old.marks.get(id)]));
  const marks = new Map(
    things.flatMap(({ id, told }): [string, string][] => {
      const mark = byKey.get(told?.key ?? '');
      // A second one with the same key is a copy
      byKey.delete(told?.key ?? '');
      return mark === undefined ? [] : [[id, mark]];
    }),
  );
  const was = scoreOf(before, old.things, { boxes, marks: old.marks, nameOf });
  const now = scoreOf(family, things, { boxes, marks, nameOf });
  const next = rescored(text, was, now);
  const told = next && read(next.text);
  if (next === undefined || told === undefined) return undefined;
  const keys = new Map(
    told.things.flatMap((thing: Thing): [string, string][] => {
      const mark = told.marks.get(thing.id);
      return mark === undefined ? [] : [[mark, thing.told?.key ?? '']];
    }),
  );
  /** What belongs to a player or a frame goes by the name of that. */
  const markNow = (id: string): string | undefined => {
    const mark = marks.get(id) ?? id;
    const { part, of = '' } =
      /^(?<part>figure|cross|said \d+ of) (?<of>.*)$/su.exec(mark)?.groups ?? {};
    if (part === undefined) return next.marks.get(mark);
    if (part.startsWith('said'))
      return `${part} ${next.marks.get(`frame ${of}`)?.slice('frame '.length) ?? ''}`;
    return `${part} ${next.marks.get(`player ${of}`)?.slice('player '.length) ?? ''}`;
  };
  return {
    text: next.text,
    keys: new Map(
      things.flatMap(({ id }): [string, string][] => {
        const key = keys.get(markNow(id) ?? '');
        return key === undefined ? [] : [[id, key]];
      }),
    ),
  };
}
