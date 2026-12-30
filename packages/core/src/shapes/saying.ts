/** What a thing says on the sheet, with its data in place of the `%names%` in its text. */
import type { Page, RichText, Run, Thing } from '../model';
import { numberOf } from './numbering';
import { around, type Family } from './place';

export type Said = {
  readonly text: RichText;
  readonly tooltip: string | undefined;
  /** What its label counts. */
  readonly number?: string | undefined;
};

/** `%name%`; a second `%` before it lets it stay as it is written. */
const HOLDER = /(?<kept>%?)%(?<name>[^\s%{}"'=;]+)%/gu;

const valueIn = ({ id, data, link }: Thing, name: string): string | undefined =>
  name === 'id' ? id : name === 'link' ? link : data?.find((one) => one.name === name)?.value;

/** Nothing for a thing that says what is written. A name that nobody knows stays there. */
export function saidOf(family: Family, page: Page, thing: Thing): Said | undefined {
  const { placeholders, text, tooltip } = thing;
  const number = numberOf(family, thing);
  if (placeholders !== true) return number === undefined ? undefined : { text, tooltip, number };
  const whose = [thing, ...around(family, thing)];
  const valueOf = (name: string): string | undefined =>
    whose.map((one) => valueIn(one, name)).find((value) => value !== undefined) ??
    (name === 'page' ? page.name : undefined);
  const filled = (words: string): string =>
    words.replaceAll(HOLDER, (all, kept, name) =>
      kept === '%' ? all.slice(1) : (valueOf(String(name)) ?? all),
    );
  const said = (run: Run): Run => ({ ...run, text: filled(run.text) });
  return {
    text: text.map(said).filter((run) => run.text !== ''),
    tooltip: tooltip === undefined ? undefined : filled(tooltip),
    number,
  };
}

const asText = (said: Said | undefined): string =>
  JSON.stringify([said?.text, said?.tooltip, said?.number]);
/** The one from before while it says the same, so that nothing is drawn again. */
export const sameSaid = (before: Said | undefined, now: Said | undefined): Said | undefined =>
  now !== undefined && before !== undefined && asText(before) === asText(now) ? before : now;
