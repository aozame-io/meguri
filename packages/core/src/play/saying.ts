/**
 * What a line between two screens says: what somebody does there, and in brackets after that when it leads this way, as in
 * `Sign in [it worked]`. Diagrams of states are written so too. It is only the text of the line, so it is seen in the drawing
 * and in every file.
 */
import { plain, richOf, type Line, type RichText } from '../model';

export type Said = {
  /** What is done. */
  readonly does: string;
  /** Under what condition, in words. Nothing where there is none. */
  readonly when: string;
};
const SAID = /^(?<does>[^]*?)\s*[[［](?<when>[^[\]［］]+)[\]］]\s*$/u;

export function saidBy(text: RichText): Said {
  const all = plain(text).trim();
  const { does = all, when = '' } = SAID.exec(all)?.groups ?? {};
  return { does: does.trim(), when: when.trim() };
}
/** With another part. The condition stands below, so that the line needs less room. */
export function saying(line: Line, change: Partial<Said>): RichText {
  const { does, when } = { ...saidBy(line.text), ...change };
  return richOf([does, ...(when.trim() === '' ? [] : [`[${when}]`])].filter(Boolean).join('\n'));
}
/** In one row, for a button. */
export const inRow = (text: RichText): string =>
  plain(text)
    .trim()
    .replaceAll(/\s*\n\s*/gu, ' ');
