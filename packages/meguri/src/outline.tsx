/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { type Stage, ThingId, sure } from '@meguri-dev/core';
import { around, familyOf, layersOf, type Entry } from '@meguri-dev/core/internal';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from '#jsx';
import { Heading, Muted, SearchField, Tree, type TreeItem, type TreeRow } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import { layerNameOf } from './layerName';
import { LayerMenu } from './layersPart';
import { linesOf, useNear } from './nearLines';
import { foundIn, holdersIn, nameOfThing, type Naming } from './outlineNames';
import { OutlineRow } from './outlineRow';
import type { DiagramWords } from './words';

import s from './outline.module.css';

/** Fewer are seen at once. */
const MANY = 12;
type Item = TreeItem & {
  readonly id: ThingId;
  readonly entry: Entry;
  readonly children?: readonly Item[];
};

/** An id that other elements can point to: a space would end it, and the ids of things in a file may have one. */
const nameIdOf = (names: string, id: string): string =>
  `${names}${id.replaceAll(/[\s~]/gu, (sign) => `~${String(sign.codePointAt(0))}`)}`;
const lineOf = (list: HTMLElement | null, id: string): HTMLElement | undefined =>
  [...(list?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])].find(
    (line) => line.dataset['item'] === id,
  );

/** The entries as the list has them. With `near`, only those are in it that are made. */
const itemsOf = (
  entries: readonly Entry[],
  naming: Naming,
  isOpen: (id: string) => boolean,
  near: ReadonlySet<string> | undefined,
): readonly Item[] =>
  entries.flatMap((entry) => {
    const { id, thing, parts } = entry;
    if (near?.has(id) === false) return [];
    const children = parts && (isOpen(id) ? itemsOf(parts, naming, isOpen, near) : []);
    return [
      {
        id,
        title: nameOfThing(thing, naming),
        entry,
        ...(children === undefined ? {} : { children }),
      },
    ];
  });

/** What is on the page, the front first, with what lies in it: to choose, hide and lock, and to change the order. */
export function Outline({ stage, words }: { stage: Stage; words: DiagramWords }) {
  const { editor, commands } = stage;
  const [open, setOpen] = useState<readonly string[]>(() => {
    // All that is there lies in one: closed, the list would say nothing
    const [only, ...others] = commands.contents();
    return only === undefined || others.length > 0 ? [] : [only.id];
  });
  const [named, setNamed] = useState<string | undefined>(undefined);
  /** The words that a name must have. */
  const [wanted, setWanted] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const names = useId();
  const page = editor.page();
  const selection = editor.selection();
  const last = selection.at(-1);
  const naming = {
    words,
    components: commands.componentNames(),
    layers: new Map(layersOf(page).map((one, i) => [one.id, layerNameOf(one, i, words)])),
  };
  const sought = wanted.trim().toLowerCase();
  const whole = commands.contents();
  const contents = sought === '' ? whole : foundIn(whole, sought, naming);
  // What is found shows wherever it lies. What was open before is so again afterwards
  const expanded = sought === '' ? open : holdersIn(contents);
  const opened = new Set<string>(expanded);
  const lines = linesOf(contents, opened);
  const { near, reveal } = useNear(ref, lines, [last, named], ({ thing }) =>
    nameOfThing(thing, naming),
  );
  const isLong = near !== undefined;
  useEffect(() => {
    if (last === undefined) return;
    const family = familyOf(editor.page().things);
    const thing = family.byId.get(last);
    // What was chosen on the drawing may lie in something that is closed here
    const outer = thing === undefined ? [] : around(family, thing).map(({ id }) => id);
    setOpen((before: readonly string[]) =>
      outer.every((id) => before.includes(id)) ? before : [...new Set([...before, ...outer])],
    );
  }, [editor, last]);
  useEffect(() => {
    if (last === undefined) return;
    if (isLong) reveal(last);
    else lineOf(ref.current, last)?.scrollIntoView({ block: 'nearest' });
  }, [last, open, isLong, reveal]);

  // Before anything is seen: a key that is pressed right then would else be lost
  useLayoutEffect(() => {
    const list = ref.current;
    const onKeyDown = (event: KeyboardEvent): void => {
      const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : undefined;
      const { target } = event;
      const on = target instanceof Element ? target.closest('[role="treeitem"]') : null;
      const id = on?.querySelector<HTMLElement>('[data-entry]')?.dataset['entry'];
      if (id === undefined || target instanceof HTMLInputElement) return;
      if (event.key === 'F2') setNamed(id);
      if (!event.altKey || by === undefined) return;
      event.preventDefault();
      commands.stepEntry(sure(ThingId, id), by);
    };
    list?.addEventListener('keydown', onKeyDown);
    return () => list?.removeEventListener('keydown', onKeyDown);
  }, [commands]);

  const canHold = useCallback(
    (id: string): boolean => {
      const thing = familyOf(editor.page().things).byId.get(id);
      return thing?.kind === 'layer' || (thing?.kind === 'shape' && thing.container);
    },
    [editor],
  );
  const focusLine = useCallback((id: string) => lineOf(ref.current, id)?.focus(), []);
  const chosen = new Set(selection);
  const layer = editor.layer();
  const line = ({ item, level, open: isOpen, current }: TreeRow<Item>) => {
    const { id, entry } = item;
    return (
      <OutlineRow
        entry={entry}
        title={item.title}
        nameId={nameIdOf(names, id)}
        level={level}
        isOpen={item.children === undefined ? undefined : isOpen}
        isCurrent={current}
        isChosen={chosen.has(id) || (entry.thing.kind === 'layer' && id === layer)}
        isNamed={named === id}
        words={words}
        commands={commands}
        canHold={canHold}
        onName={setNamed}
        onFocus={focusLine}
      />
    );
  };
  return (
    <div ref={ref} className={s['outline']}>
      <div className={s['head']}>
        <Heading level={3} className={s['title']}>
          {words.layers}
        </Heading>
        <LayerMenu editor={editor} words={words} />
      </div>
      {page.things.length < MANY && wanted === '' ? null : (
        <div className={s['find']}>
          <SearchField
            aria-label={words.findEntry}
            placeholder={words.findEntry}
            onInput={(event: FieldEvent) => setWanted(valueOf(event))}
          />
        </div>
      )}
      <div
        style={{
          paddingBlock: `calc(${String(near?.above ?? 0)} * var(--najimu-control-m)) calc(${String(near?.below ?? 0)} * var(--najimu-control-m))`,
        }}
      >
        <Tree<Item>
          className={s['tree']}
          label={words.contents}
          items={itemsOf(contents, naming, (id) => opened.has(id), near?.ids)}
          expanded={expanded}
          onExpand={sought === '' ? setOpen : () => undefined}
          selected={last}
          nameId={({ id }) => nameIdOf(names, id)}
          empty={sought === '' ? words.noContents : words.noEntry}
        >
          {line}
        </Tree>
      </div>
      {page.things.length > 2 ? (
        <p className={s['help']}>
          <Muted>{words.contentsHelp}</Muted>
        </p>
      ) : null}
    </div>
  );
}
