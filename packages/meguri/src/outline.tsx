/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage, Thing } from '@meguri-dev/core';
import { around, familyOf, plain, type Entry } from '@meguri-dev/core/internal';

import { ChevronRightIcon, EyeIcon, EyeOffIcon, LockIcon } from '#icons';
import { useEffect, useId, useRef, useState } from '#jsx';
import { Muted, Tool, Tree, type TreeItem, type TreeRow } from '#soroe-ui';

import { cx } from './cx';
import { kindNameOf } from './describe';
import { dragEntry } from './dragEntry';
import type { PressEvent } from './events';
import type { DiagramWords } from './words';

import s from './outline.module.css';

type Item = TreeItem & { readonly entry: Entry; readonly children?: readonly Item[] };
type Pressed = { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean };

type Naming = { words: DiagramWords; components: ReadonlyMap<string, string> };
/** What a thing is called in the list: by the name of its component, by what is written on it, or by its form. */
function nameOf(thing: Thing, { words, components }: Naming): string {
  const names = [
    thing.kind === 'shape' ? thing.component?.name : undefined,
    plain(thing.text).trim().split('\n')[0],
    components.get(thing.copyOf ?? ''),
  ];
  const own = names.find((name) => name !== undefined && name.trim() !== '');
  return own ?? (thing.kind === 'layer' ? words.layer : kindNameOf(thing, words));
}

const items = new WeakMap<Entry, Item>();
/** The same one while nothing in it changes: the list draws only the lines that are new. */
function itemOf(entry: Entry, naming: Naming): Item {
  const { id, thing, parts } = entry;
  const title = nameOf(thing, naming);
  const children = parts?.map((part) => itemOf(part, naming));
  const before = items.get(entry);
  const isSame =
    before?.title === title && before.children?.every((one, i) => one === children?.[i]) !== false;
  if (isSame) return before;
  const item: Item = { id, title, entry, ...(children === undefined ? {} : { children }) };
  items.set(entry, item);
  return item;
}

/** What is on the page, the front first, with what lies in it: to choose, hide and lock, and to change the order. */
export function Outline({ stage, words }: { stage: Stage; words: DiagramWords }) {
  const { editor, commands } = stage;
  const [open, setOpen] = useState<readonly string[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const names = useId();
  const page = editor.page();
  const selection = editor.selection();
  const last = selection.at(-1);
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
    const lines = [...(ref.current?.querySelectorAll('[data-entry]') ?? [])];
    lines
      .find((line) => line instanceof HTMLElement && line.dataset['entry'] === last)
      ?.scrollIntoView({ block: 'nearest' });
  }, [last, open]);

  useEffect(() => {
    const list = ref.current;
    const onKeyDown = (event: KeyboardEvent): void => {
      const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : undefined;
      const { target } = event;
      const on = target instanceof Element ? target.closest('[role="treeitem"]') : null;
      const id = on?.querySelector<HTMLElement>('[data-entry]')?.dataset['entry'];
      if (!event.altKey || by === undefined || id === undefined) return;
      event.preventDefault();
      commands.stepEntry(id, by);
    };
    list?.addEventListener('keydown', onKeyDown);
    return () => list?.removeEventListener('keydown', onKeyDown);
  }, [commands]);

  const chosen = new Set(selection);
  const layer = editor.layer();
  const naming = { words, components: commands.componentNames() };
  const { byId } = familyOf(page.things);
  const canHold = (id: string): boolean => {
    const thing = byId.get(id);
    return thing?.kind === 'layer' || (thing?.kind === 'shape' && thing.container);
  };
  const line = ({ item, level, open: isOpen, current }: TreeRow<Item>) => {
    const { id, entry } = item;
    const { thing } = entry;
    const isChosen = chosen.has(id) || (thing.kind === 'layer' && id === layer);
    const tabIndex = current ? 0 : -1;
    return (
      <div
        className={cx(
          s['entry'],
          isChosen && s['is-chosen'],
          entry.isOut && s['is-out'],
          entry.isLocked && s['is-locked'],
        )}
        data-entry={id}
        style={{ paddingInlineStart: `calc(${String(level - 1)} * var(--soroe-space-m))` }}
      >
        <span className={cx(s['arrow'], isOpen && s['is-open'])}>
          {item.children === undefined ? null : <ChevronRightIcon />}
        </span>
        <Tool
          id={`${names}${id}`}
          className={s['name']}
          tabIndex={-1}
          title={item.title}
          onPointerDown={(event: PressEvent) => dragEntry(event, id, commands, canHold)}
          onClick={(event: Pressed) => {
            commands.chooseEntry(id, event.ctrlKey || event.metaKey || event.shiftKey);
            commands.show();
          }}
        >
          {item.title}
        </Tool>
        <Tool
          className={s['sign']}
          tabIndex={tabIndex}
          title={words.hideEntry(item.title)}
          aria-label={words.hideEntry(item.title)}
          aria-pressed={thing.hidden}
          onClick={() => commands.putEntry(id, { hidden: !thing.hidden })}
        >
          {thing.hidden ? <EyeOffIcon /> : <EyeIcon />}
        </Tool>
        <Tool
          className={s['sign']}
          tabIndex={tabIndex}
          title={words.lockEntry(item.title)}
          aria-label={words.lockEntry(item.title)}
          aria-pressed={thing.locked}
          onClick={() => commands.putEntry(id, { locked: !thing.locked })}
        >
          <LockIcon />
        </Tool>
      </div>
    );
  };
  return (
    <div ref={ref} className={s['outline']}>
      <Tree<Item>
        className={s['tree']}
        label={words.contents}
        items={commands.contents().map((entry) => itemOf(entry, naming))}
        expanded={open}
        onExpand={setOpen}
        selected={last}
        nameId={({ id }) => `${names}${id}`}
        empty={words.noContents}
      >
        {line}
      </Tree>
      {page.things.length > 2 ? (
        <p className={s['help']}>
          <Muted>{words.contentsHelp}</Muted>
        </p>
      ) : null}
    </div>
  );
}
