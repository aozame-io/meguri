/** What a published catalog says about its parts: `index.json` and the files that `manifests/components.json` names. */
import { givenIn, valueOf } from './snippet';
import { isPropValue, isRecord, type Props, type PropValue } from './values';

export type CatalogStory = { readonly id: string; readonly name: string };
/** A component, with the stories that show it. */
export type CatalogPart = {
  readonly id: string;
  readonly name: string;
  /** The titles above it, such as `Components`; empty when there are none. */
  readonly group: string;
  readonly about?: string | undefined;
  readonly stories: readonly CatalogStory[];
};

/** A prop that can be set in a field; those that take functions, elements or lists are left out. */
export type CatalogProp = {
  readonly name: string;
  readonly about?: string;
  readonly kind: 'text' | 'number' | 'boolean' | 'choice';
  /** Of a `choice`. */
  readonly options: readonly PropValue[];
  /** What it is when nobody sets it. */
  readonly standard?: PropValue;
};
export type StoryFacts = {
  /** What the component gets in this story, as far as its code says it. */
  readonly given: Props;
  readonly snippet?: string;
};
export type PartDetails = {
  /** The component as the code calls it. */
  readonly name: string;
  readonly props: readonly CatalogProp[];
  /** The lines that bring it into a file. */
  readonly imports: readonly string[];
  readonly stories: ReadonlyMap<string, StoryFacts>;
};

type Json = Readonly<Record<string, unknown>>;
const inside = (value: unknown, name: string): Json => {
  const found = isRecord(value) ? value[name] : undefined;
  return isRecord(found) ? found : {};
};
const textIn = (value: unknown, name: string): string | undefined => {
  const found = isRecord(value) ? value[name] : undefined;
  return typeof found === 'string' && found !== '' ? found : undefined;
};
const partOf = (story: string): string => story.replace(/--.*$/u, '');

/** A story that is left out of the sidebar is not offered. */
function isOffered(entry: unknown): boolean {
  if (!isRecord(entry) || entry['type'] !== 'story' || entry['subtype'] === 'test') return false;
  const { tags } = entry;
  return !Array.isArray(tags) || tags.includes('dev');
}

/** The parts in the order of the catalog; `undefined` when the file is no index of one. */
export function partsIn(index: unknown, manifest: unknown): CatalogPart[] | undefined {
  if (!isRecord(index) || !isRecord(index['entries'])) return undefined;
  const known = inside(manifest, 'components');
  const stories = Object.values(index['entries'])
    .filter(isOffered)
    .flatMap((entry) => {
      const [id, title, name] = ['id', 'title', 'name'].map((key) => textIn(entry, key));
      return id === undefined || title === undefined ? [] : [{ id, title, name: name ?? id }];
    });
  return [...Map.groupBy(stories, ({ id }) => partOf(id))].map(([id, all]) => {
    const titles = (all[0]?.title ?? id).split('/').map((title) => title.trim());
    return {
      id,
      name: titles.at(-1) ?? id,
      group: titles.slice(0, -1).join(' / '),
      about: textIn(known[id], 'description'),
      stories: all.map(({ id: story, name }) => ({ id: story, name })),
    };
  });
}

/** Where the manifest says that more about the part is, from the folder of the manifest. */
export const refIn = (manifest: unknown, part: string, name: string): string | undefined =>
  textIn(inside(inside(inside(manifest, 'components'), part), name), '$ref')?.replace(/#.*$/u, '');

/** Not for a reader of a drawing to set. */
const OWN = new Set(['className', 'class', 'style', 'key', 'ref', 'id', 'slot']);
/** Types that a text is one of: `ReactNode`, `string | undefined`. */
const TEXTS =
  /^(?:string|\w*\.?(?:ReactNode|ReactElement|ComponentChildren|ComponentChild|Child|VNode|JSX\.Element))$/u;

function kindOf(type: Json): Pick<CatalogProp, 'kind' | 'options'> | undefined {
  const name = textIn(type, 'name') ?? '';
  if (name === 'number' || name === 'boolean') return { kind: name, options: [] };
  if (name === 'enum') {
    const values: readonly unknown[] = Array.isArray(type['value']) ? type['value'] : [];
    const options = values.flatMap((one) => valueOf(textIn(one, 'value') ?? '') ?? []);
    return options.length === 0 ? undefined : { kind: 'choice', options };
  }
  const isText = (textIn(type, 'raw') ?? name).split('|').some((one) => TEXTS.test(one.trim()));
  return isText ? { kind: 'text', options: [] } : undefined;
}
function documented(docgen: Json): CatalogProp[] {
  return Object.entries(inside(inside(docgen, 'reactDocgenTypescript'), 'props')).flatMap(
    ([name, prop]) => {
      const kind = kindOf(inside(prop, 'type'));
      if (kind === undefined || OWN.has(name)) return [];
      const about = textIn(prop, 'description');
      const standard = valueOf(textIn(inside(prop, 'defaultValue'), 'value') ?? '');
      return [
        {
          name,
          ...kind,
          ...(about === undefined ? {} : { about }),
          ...(standard === undefined ? {} : { standard }),
        },
      ];
    },
  );
}
/** Catalogs of some frameworks say nothing about the props: then those are known that the stories set. */
function used(stories: Iterable<StoryFacts>): CatalogProp[] {
  const values = new Map([...stories].flatMap(({ given }) => Object.entries(given)));
  return [...values]
    .filter(([name]) => !OWN.has(name))
    .map(([name, value]) => ({
      name,
      kind: typeof value === 'string' ? 'text' : typeof value === 'number' ? 'number' : 'boolean',
      options: [],
    }));
}

/** What the two files about a part say: that of its props, and that of its stories. */
export function detailsIn(part: string, docgen: unknown, stories: unknown): PartDetails {
  const [props, docs] = [docgen, stories].map((file) => inside(inside(file, 'components'), part));
  const name = textIn(docs, 'name') ?? textIn(props, 'name') ?? '';
  const facts = new Map(
    Object.entries(inside(docs, 'stories')).map(([id, story]): [string, StoryFacts] => {
      const snippet = textIn(story, 'snippet');
      return [
        id,
        snippet === undefined ? { given: {} } : { given: givenIn(snippet, name), snippet },
      ];
    }),
  );
  const known = documented(props ?? {});
  return {
    name,
    props: known.length === 0 ? used(facts.values()) : known,
    imports: (textIn(docs, 'import') ?? '')
      .split('\n')
      .filter((line) => name !== '' && line.split(/\W+/u).includes(name)),
    stories: facts,
  };
}

/** The same value as one of the options has, which a field gives as a text. */
export const optionOf = (options: readonly PropValue[], text: string): PropValue | undefined =>
  options.find((option) => String(option) === text);
/** Only what the part can still take: a newer catalog may have dropped a prop, or changed what it can be. */
export function takenBy({ props }: PartDetails, set: Props): Props {
  return Object.fromEntries(
    Object.entries(set).filter(([name, value]) => {
      const prop = props.find((one) => one.name === name);
      if (prop === undefined || !isPropValue(value)) return false;
      if (prop.kind === 'choice') return prop.options.includes(value);
      return typeof value === (prop.kind === 'text' ? 'string' : prop.kind);
    }),
  );
}
