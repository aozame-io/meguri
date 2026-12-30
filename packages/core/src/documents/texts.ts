/** How ids and words of a drawing are written in a text of Markdown. */
import { plainly } from '../database/tableSheet';
import { plain, type Thing } from '../model';

/** Nothing in it ends a comment of HTML or MDX: `>` and `/` are written otherwise. */
export const keyOf = (id: string): string => encodeURIComponent(id).replaceAll('*', '%2A');
/** Each line as it was typed, and no sign of Markdown at its beginning. */
export const lines = (text: string): string =>
  text
    .trim()
    .split(/\r?\n/u)
    .map((line) => plainly(line).replace(/^(?=[-+#=])|(?<=^\d+)(?=[).])/u, '\\'))
    .join('\\\n')
    .replaceAll(/(?:\\\n)*\\\n\\\n/gu, '\n\n');
export const calledBy = (thing: Thing): string => (thing.name ?? plain(thing.text)).trim();
