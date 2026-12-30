/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Catalog, CatalogProp, PartDetails, Props, PropValue, Shape } from '@meguri-dev/core';
import {
  codeOf,
  fitsAddress,
  isNarrow,
  optionOf,
  partWith,
  patched,
  propsOf,
  takenBy,
  withProps,
  withStory,
  type FromCatalog,
} from '@meguri-dev/core/internal';

import { CopyIcon } from '#icons';
import { useEffect, useState } from '#jsx';
import { Button, Choice, Heading, Muted } from '#najimu-ui';

import { wantedWords } from './catalogWords';
import { ChooseRow, NumberRow, TextRow } from './fields';
import type { PanelProps } from './formatParts';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** What the catalog says about the part, once it has said it. */
function useDetails(
  catalog: Catalog | undefined,
  part: string | undefined,
): PartDetails | undefined {
  type Said = { readonly part: string; readonly details: PartDetails };
  const [said, setSaid] = useState<Said | undefined>(undefined);
  useEffect(() => {
    let isNow = true;
    const ask = async (): Promise<void> => {
      if (catalog === undefined || part === undefined) return;
      try {
        const details = await catalog.details(part);
        if (isNow) setSaid({ part, details });
      } catch {
        // The part is shown without them, and they are asked for again the next time it is chosen
      }
    };
    void ask();
    return () => {
      isNow = false;
    };
  }, [catalog, part]);
  return said?.part === part ? said?.details : undefined;
}

type FieldProps = {
  prop: CatalogProp;
  value: PropValue | undefined;
  words: DiagramWords;
  onChange: (value: PropValue | undefined) => void;
};
function PropField({ prop, value, words, onChange }: FieldProps) {
  const { name, kind, options } = prop;
  if (kind === 'boolean')
    return (
      <Choice type="checkbox" checked={value === true} onChange={(on: boolean) => onChange(on)}>
        {name}
      </Choice>
    );
  if (kind === 'choice')
    return (
      <ChooseRow
        label={name}
        value={value === undefined ? '' : String(value)}
        options={[
          ...(value === undefined ? [['', words.propUnset] as const] : []),
          ...options.map((option) => [String(option), String(option)] as const),
        ]}
        onChange={(text) => onChange(optionOf(options, text))}
      />
    );
  if (kind === 'number')
    return (
      <NumberRow label={name} value={typeof value === 'number' ? value : 0} onChange={onChange} />
    );
  return (
    <TextRow
      label={name}
      value={value === undefined ? '' : String(value)}
      mayBeEmpty
      onChange={onChange}
    />
  );
}

/** The code of the part as it is here, to take along. */
function Code({ code, words }: { code: string; words: DiagramWords }) {
  // What was copied: other code is not said to be
  const [copied, setCopied] = useState('');
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
    } catch {
      // Not allowed here
    }
  };
  return (
    <>
      <Button
        size="s"
        onClick={() => {
          void copy();
        }}
      >
        <CopyIcon />
        {words.copyCode}
      </Button>
      <span role="status">{copied === code ? <Muted>{words.copied}</Muted> : null}</span>
    </>
  );
}

const without = (props: Props, name: string): Props =>
  Object.fromEntries(Object.entries(props).filter(([one]) => one !== name));

const namesOf = (entries: readonly (readonly [string, PropValue])[]): string =>
  entries.map(([name]) => name).join(', ');

export type CatalogPartProps = PanelProps & {
  shape: Shape;
  given: FromCatalog;
  catalogs: readonly Catalog[];
  /** Whether a field above this has all stories already. */
  isChosenAbove: boolean;
};
/** The part of a catalog that a shape shows: which of its stories, and its props. */
export function CatalogPart(all: CatalogPartProps) {
  const { editor, words, shape, given, catalogs, isChosenAbove } = all;
  const catalog = catalogs.find(({ address }) => address === given.catalog);
  const part = catalog && partWith(catalog, given.story);
  // The story may be gone while the component is still there
  const [own = ''] = given.story.split('--');
  const near = part ?? catalog?.parts.find(({ id }) => id === own);
  const details = useDetails(catalog, part?.id);
  const change = (next: (one: Shape) => Shape, group?: string): void => {
    editor.edit(
      (page) => patched(page, [shape.id], (one) => (one.kind === 'shape' ? next(one) : one)),
      group === undefined ? {} : { group },
    );
  };
  if (catalog === undefined)
    return (
      <section className={s['part']} aria-label={words.catalogPart}>
        <Heading level={3} className={s['title']}>
          {words.catalogPart}
        </Heading>
        <Muted>{wantedWords(words, given.catalog)}</Muted>
      </section>
    );
  // A screen that the app has beside its catalog, or a story that stops on its way
  if (given.catalog === '' && part === undefined) return null;
  const { props } = given;
  const first = details?.stories.get(given.story)?.given ?? {};
  const set = (name: string, value: PropValue | undefined): void => {
    const same = value === undefined || value === first[name];
    change((one) => {
      // As they are now: two fields may be changed before the panel is drawn again
      const now = propsOf(one);
      return withProps(one, same ? without(now, name) : { ...now, [name]: value });
    }, `prop ${name}`);
  };
  const taken = details === undefined ? props : takenBy(details, props);
  const gone = Object.keys(props).filter((name) => !Object.hasOwn(taken, name));
  const texts = catalog.takesAll === true ? [] : Object.entries(taken);
  const dropped = texts.filter(([, value]) => !fitsAddress(value));
  const late =
    catalog.isOlder?.() === true
      ? texts.filter(([, value]) => fitsAddress(value) && !isNarrow(value))
      : [];
  const code = details && codeOf(details, given.story, taken);
  const stories = near?.stories ?? [];
  return (
    <section className={s['part']} aria-label={words.catalogPart}>
      <Heading level={3} className={s['title']}>
        {near?.name ?? words.catalogPart}
      </Heading>
      {near === undefined || isChosenAbove ? null : (
        <ChooseRow
          label={words.story}
          value={given.story}
          options={[
            ...(part === undefined ? [[given.story, given.story] as const] : []),
            ...stories.map(({ id, name }) => [id, name] as const),
          ]}
          onChange={(id) => change((one) => withStory(one, id))}
        />
      )}
      {part === undefined ? <Muted>{words.storyGone}</Muted> : null}
      {details?.props.map((prop) => (
        <PropField
          key={`${shape.id} ${prop.name}`}
          prop={prop}
          value={taken[prop.name] ?? first[prop.name] ?? prop.standard}
          words={words}
          onChange={(value) => set(prop.name, value)}
        />
      ))}
      {details?.props.length === 0 ? <Muted>{words.noProps}</Muted> : null}
      <div role="status">
        {dropped.length === 0 ? null : <Muted>{words.textDropped(namesOf(dropped))}</Muted>}
        {late.length === 0 ? null : <Muted>{words.catalogOlder(namesOf(late))}</Muted>}
        {gone.length === 0 ? null : <Muted>{words.propsGone(gone.join(', '))}</Muted>}
      </div>
      {Object.keys(props).length === 0 ? null : (
        <Button size="s" onClick={() => change((one) => withProps(one, {}))}>
          {words.resetProps}
        </Button>
      )}
      {code === undefined ? null : <Code code={code} words={words} />}
    </section>
  );
}
