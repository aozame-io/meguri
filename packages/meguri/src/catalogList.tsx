/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Catalog, CatalogPart, Stage } from '@meguri-dev/core';
import { catalogsIn, copyName, partShape } from '@meguri-dev/core/internal';

import { CloseIcon } from '#icons';
import { useState } from '#jsx';
import {
  Accordion,
  Button,
  Disclosure,
  Heading,
  RowButton,
  SearchField,
  ToolButton,
} from '#najimu-ui';

import { CatalogSources } from './catalogSources';
import { wantedWords } from './catalogWords';
import { dragIn } from './dragIn';
import { valueOf, type ClickEvent, type FieldEvent, type OnAdded, type PressEvent } from './events';
import type { Catalogs, OpenedCatalog } from './useCatalogs';
import type { DiagramWords } from './words';

import s from './palette.module.css';

type Common = { stage: Stage; words: DiagramWords; onAdded: OnAdded };
/** A line of the list: a part as its first story has it, or one of its other stories that was looked for. */
type Offer = { readonly part: CatalogPart; readonly at: number; readonly title: string };

function Offered({
  offers,
  catalog,
  stage,
  onAdded,
}: Common & { offers: readonly Offer[]; catalog: Catalog }) {
  return (
    <ul className={s['own-list']}>
      {offers.map(({ part, at, title }) => {
        const story = part.stories[at];
        if (story === undefined) return null;
        const made = () => [partShape({ ...part, catalog: catalog.address, story })];
        return (
          <li key={story.id} className={s['own']}>
            <RowButton
              size="s"
              truncate
              className={s['own-shape']}
              aria-label={title}
              title={part.about === undefined ? title : <span title={part.about}>{title}</span>}
              onPointerDown={(event: PressEvent) =>
                dragIn(event, { stage: () => stage, what: made(), onAdded })
              }
              onClick={(event: ClickEvent) => {
                stage.commands.addToMiddle(made());
                onAdded(event);
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}

const folded = (text: string): string => text.normalize('NFKC').toLowerCase();
/** The parts with that name or group. A story is only listed by itself when the words are in its own name. */
function offersFor(parts: readonly CatalogPart[], wanted: string): Offer[] {
  const asked = folded(wanted).split(/\s+/u).filter(Boolean);
  const has = (text: string): boolean => asked.every((word) => folded(text).includes(word));
  return parts.flatMap((part): Offer[] => {
    if (has(`${part.group} ${part.name}`)) return [{ part, at: 0, title: part.name }];
    return part.stories.flatMap(({ name }, at) =>
      has(`${part.group} ${part.name} ${name}`)
        ? [{ part, at, title: `${part.name}: ${name}` }]
        : [],
    );
  });
}

const listed = (parts: readonly CatalogPart[]): Offer[] =>
  parts.map((part) => ({ part, at: 0, title: part.name }));

function OneCatalog(props: Common & { catalog: Catalog; onClose: (() => void) | undefined }) {
  const { catalog, onClose, words } = props;
  const { name, parts } = catalog;
  const [wanted, setWanted] = useState('');
  const groups = [...Map.groupBy(parts, ({ group }) => group)];
  const found = wanted.trim() === '' ? undefined : offersFor(parts, wanted);
  return (
    <section aria-label={name}>
      <Head name={name} words={words} onClose={onClose} />
      <SearchField
        aria-label={words.findPart(name)}
        placeholder={words.findByName}
        onInput={(event: FieldEvent) => setWanted(valueOf(event))}
      />
      <p className={s['nothing']} role="status">
        {found?.length === 0 ? words.noPart : ''}
      </p>
      {found === undefined && groups.length > 1 ? (
        <Accordion>
          {groups.map(([group, some], i) => (
            <Disclosure key={group} title={group === '' ? name : group} level={4} open={i === 0}>
              <Offered {...props} offers={listed(some)} />
            </Disclosure>
          ))}
        </Accordion>
      ) : (
        <Offered {...props} offers={found ?? listed(parts)} />
      )}
    </section>
  );
}
type HeadProps = { name: string; words: DiagramWords; onClose: (() => void) | undefined };
function Head({ name, words, onClose }: HeadProps) {
  return (
    <div className={s['head']}>
      <Heading level={4} className={s['kit-name']}>
        {name}
      </Heading>
      {onClose === undefined ? null : (
        <ToolButton icon={<CloseIcon />} label={words.closeCatalog(name)} onClick={onClose} />
      )}
    </div>
  );
}
/** One of the reader that cannot be used yet, or at all. */
function Unread({ address, reading, ...head }: Omit<HeadProps, 'name'> & OpenedCatalog) {
  if (typeof reading !== 'string') return null;
  const { words } = head;
  return (
    <div>
      <Head name={address} {...head} />
      <p className={s['none']} role={reading === 'opening' ? 'status' : 'alert'}>
        {reading === 'opening' ? words.openingCatalog : words.catalogProblems[reading]}
      </p>
    </div>
  );
}

/** The parts of the catalogs that are open, each to be pressed or dragged onto the page. Left out when there can be none. */
export function CatalogList({ catalogs, ...common }: Common & { catalogs: Catalogs }) {
  const { all, opened, open, close, take } = catalogs;
  const { stage, words } = common;
  if (opened === undefined && take === undefined && all.length === 0) return null;
  const known = new Set([...all, ...(opened ?? [])].map(({ address }) => address));
  const missing = catalogsIn(stage.editor.diagram()).filter((address) => !known.has(address));
  const closing = (address: string): (() => void) | undefined =>
    opened?.some((one) => one.address === address) === true ||
    (take !== undefined && copyName(address) !== undefined)
      ? () => close(address)
      : undefined;
  return (
    <section className={s['owns']} aria-label={words.catalogs}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.catalogs}
        </Heading>
      </div>
      {known.size === 0 && missing.length === 0 ? (
        <p className={s['none']}>{words.noCatalogs}</p>
      ) : null}
      {opened === undefined
        ? null
        : missing.map((address) => (
            <div key={address} className={s['wanted']}>
              <p className={s['none']}>{wantedWords(words, address)}</p>
              {copyName(address) === undefined ? (
                <Button
                  size="s"
                  onClick={() => {
                    open(address);
                  }}
                >
                  {words.openCatalog}
                </Button>
              ) : null}
            </div>
          ))}
      {all.map((catalog) => (
        <OneCatalog
          key={catalog.address}
          catalog={catalog}
          onClose={closing(catalog.address)}
          {...common}
        />
      ))}
      {opened?.map((one) => (
        <Unread key={one.address} words={words} onClose={() => close(one.address)} {...one} />
      ))}
      <CatalogSources
        words={words}
        open={opened === undefined ? undefined : open}
        take={take}
        isFirst={known.size === 0 && missing.length === 0}
      />
    </section>
  );
}
