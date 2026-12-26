import { tagsIn } from '../about';
/** What a thing says beside its text. In a `.drawio` file these are attributes of the `object` around its cell. */
import type { About, Datum } from '../model';
import type { XmlElement } from './xml';

/** Those that are no data of the one who draws: ours to read, or only for diagrams.net. */
const RESERVED = new Set([
  'id',
  'label',
  'link',
  'tooltip',
  'placeholders',
  'placeholder',
  'tags',
  'styleRules',
  'meguriComments',
  'xmlns',
]);
const FIRST = String.raw`A-Z_a-z\u{C0}-\u{D6}\u{D8}-\u{F6}\u{F8}-\u{2FF}\u{370}-\u{37D}\u{37F}-\u{1FFF}\u{200C}\u{200D}\u{2070}-\u{218F}\u{2C00}-\u{2FEF}\u{3001}-\u{D7FF}\u{F900}-\u{FDCF}\u{FDF0}-\u{FFFD}\u{10000}-\u{EFFFF}`;
/** A name as XML has it. Without `:`, which needs a declaration: diagrams.net would not open the file. */
const LATER = String.raw`${FIRST}\-.0-9\u{B7}\u{300}-\u{36F}\u{203F}\u{2040}`;
const NAME = new RegExp(`^[${FIRST}][${LATER}]*$`, 'u');
/** Whether something can be kept by this name: it has to be one that an attribute can have. */
export const isDataName = (name: string): boolean => NAME.test(name) && !RESERVED.has(name);
const FIRST_ONE = new RegExp(`^[${FIRST}]`, 'u');
const NO_LATER = new RegExp(`[^${LATER}]`, 'gu');
/** A name as near to the text as an attribute can have, and never one of those that are `taken`. */
export function nameOfData(text: string, taken: ReadonlySet<string>): string {
  const later = text.replaceAll(NO_LATER, '_');
  // `2026` is a name with something before it
  const name = FIRST_ONE.test(later) ? later : `_${later}`;
  const free = (count: number): string => {
    const next = count === 1 ? name : `${name}_${String(count)}`;
    return taken.has(next) ? free(count + 1) : next;
  };
  return free(1);
}

export function aboutOf(around: XmlElement | undefined): About {
  if (around === undefined) return {};
  const { link, tooltip, placeholders } = around.attrs;
  const tags = tagsIn(around.attrs['tags'] ?? '');
  const data = Object.entries(around.attrs).flatMap(([name, value]): Datum[] =>
    isDataName(name) ? [{ name, value }] : [],
  );
  return {
    ...(link === undefined || link === '' ? {} : { link }),
    ...(tooltip === undefined || tooltip === '' ? {} : { tooltip }),
    ...(data.length === 0 ? {} : { data }),
    ...(tags.length === 0 ? {} : { tags }),
    ...(placeholders === '1' ? { placeholders: true } : {}),
  };
}

const tagsAs = ({ tags = [] }: About): string | undefined =>
  tags.length === 0 ? undefined : tags.join(' ');
const namesIn = (data: About['data'] = []): string => data.map(({ name }) => name).join(' ');

/** The attributes of the element with what a thing says now in place of what it said `before`. */
export function withAboutIn(
  attrs: XmlElement['attrs'],
  before: About,
  now: About,
): Record<string, string> {
  const own: Record<string, string | undefined> = {
    ...(before.link === now.link ? {} : { link: now.link }),
    ...(before.tooltip === now.tooltip ? {} : { tooltip: now.tooltip }),
    ...(tagsAs(before) === tagsAs(now) ? {} : { tags: tagsAs(now) }),
    ...((before.placeholders ?? false) === (now.placeholders ?? false)
      ? {}
      : { placeholders: now.placeholders === true ? '1' : undefined }),
  };
  const data = (now.data ?? []).map(({ name, value }): [string, string] => [name, value]);
  // While the names are the same each stays where it is in the file
  const kept =
    namesIn(before.data) === namesIn(now.data)
      ? attrs
      : Object.fromEntries(Object.entries(attrs).filter(([name]) => !isDataName(name)));
  return Object.fromEntries(
    Object.entries({ ...kept, ...own, ...Object.fromEntries(data) }).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
}
