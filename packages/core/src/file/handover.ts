/** What a drawing says to whoever builds it, in a file. diagrams.net keeps the words, which are our own. */
import { soundNote, TELLS, type Handed, type Measured, type Note } from '../handover';
import { extraIn, withExtraIn } from './extras';
import { heard, said, type Find } from './find';
import { flag, list, oneOf, partsOf, string, thingId, type Read } from './values';
import type { XmlElement } from './xml';

const READY = 'meguriReady';
const NOTE = 'meguriHint';
const TOLD = 'meguriHintShows';
const MEASURES = 'meguriMeasures';

const readNote: Read<Note | undefined> = (value, at) => {
  const { get } = partsOf(value, at);
  return soundNote({
    text: get('text', string, ''),
    tells: get('tells', list(oneOf(...TELLS)), []),
  });
};
export const readHanded: Read<Handed> = (value, at) => {
  const { get } = partsOf(value, at);
  const [ready, note] = [get('ready', flag, false), get('note', readNote, undefined)];
  return { ...(ready ? { ready } : {}), ...(note === undefined ? {} : { note }) };
};

export function handedOf(find: Find): Handed {
  const words = find(TOLD)?.split(',') ?? [];
  const note = soundNote({
    text: heard(find(NOTE)) ?? '',
    tells: TELLS.filter((tell) => words.includes(tell)),
  });
  return {
    ...(find(READY) === '1' ? { ready: true } : {}),
    ...(note === undefined ? {} : { note }),
  };
}
export const handedIn = ({ ready, note }: Handed): Record<string, string | undefined> => ({
  [READY]: ready === true ? '1' : undefined,
  [NOTE]: note === undefined || note.text === '' ? undefined : said(note.text),
  [TOLD]: note === undefined || note.tells.length === 0 ? undefined : note.tells.join(','),
});

const readMeasured: Read<Measured> = (value, at) => {
  const { need } = partsOf(value, at);
  return { from: need('from', thingId), to: need('to', thingId) };
};
export const readMeasures: Read<readonly Measured[]> = list(readMeasured);
export const measuresIn = (around: XmlElement | undefined): readonly Measured[] | undefined =>
  extraIn(around, MEASURES, readMeasures);
export const withMeasuresIn = (
  element: XmlElement,
  measures: readonly Measured[] | undefined,
): XmlElement =>
  withExtraIn(element, MEASURES, [
    element.name === 'mxCell' ? undefined : measuresIn(element),
    measures,
  ]);
