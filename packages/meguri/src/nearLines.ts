/**
 * Only the lines of a long list that are near what is seen of it: ten thousand of them take seconds to make, and slow
 * down the whole editor. It goes away as soon as the `Tree` of Najimu does that by itself.
 */
import type { ThingId } from '@meguri-dev/core';
import type { Entry } from '@meguri-dev/core/internal';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from '#jsx';

/** A line that shows: what is around it, and its place among those beside it, from 1. */
export type Line = {
  readonly entry: Entry;
  readonly home: Line | undefined;
  readonly place: number;
  readonly count: number;
};
/** From the top to the bottom, with what is in the open ones. */
export function linesOf(entries: readonly Entry[], open: ReadonlySet<string>): readonly Line[] {
  const lines: Line[] = [];
  const add = (inside: readonly Entry[], home: Line | undefined): void =>
    inside.forEach((entry, i) => {
      const line = { entry, home, place: i + 1, count: inside.length };
      lines.push(line);
      if (entry.parts !== undefined && open.has(entry.id)) add(entry.parts, line);
    });
  add(entries, undefined);
  return lines;
}

/** Up to this many, all are made. */
const ALL = 100;
/** So many more than are seen, above and below. The window moves in steps of the same size. */
const MORE = 12;
/** Where nothing has a size yet. */
const [ROW, SEEN] = [28, 40];
type Span = { readonly from: number; readonly to: number };

type Near = {
  readonly ids: ReadonlySet<string>;
  /** How many lines are left out above and below. */
  readonly above: number;
  readonly below: number;
};
/** What is made: the lines of the span, those of `kept`, and what they lie in. */
export function nearIn(lines: readonly Line[], { from, to }: Span, kept: readonly unknown[]): Near {
  const ids = new Set<string>();
  const add = (line: Line | undefined): void => {
    if (line === undefined || ids.has(line.entry.id)) return;
    ids.add(line.entry.id);
    add(line.home);
  };
  lines.slice(from, to).forEach(add);
  lines.filter(({ entry }) => kept.includes(entry.id)).forEach(add);
  const left = (part: readonly Line[]) => part.filter(({ entry }) => !ids.has(entry.id)).length;
  return { ids, above: left(lines.slice(0, from)), below: left(lines.slice(to)) };
}

const rowIn = (list: HTMLElement, id: string): HTMLElement | undefined =>
  [...list.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(
    (row) => row.dataset['item'] === id,
  );
/** Where the lines begin in what scrolls, and how high they are. */
function sizesOf(list: HTMLElement) {
  const tree = list.querySelector<HTMLElement>('[role="tree"]');
  const panel = list.closest('aside');
  if (tree === null || panel === null) return undefined;
  const row = tree.querySelector('[role="treeitem"]')?.getBoundingClientRect().height ?? 0;
  // The room of the lines that are left out is around the tree
  const top =
    (tree.parentElement ?? tree).getBoundingClientRect().top - panel.getBoundingClientRect().top;
  return { panel, top, row: row === 0 ? ROW : row };
}

/** Lines whose name begins with the letter, from the one after `at` on and around. */
function startingWith(
  lines: readonly Line[],
  at: number,
  letter: string,
  nameOf: (entry: Entry) => string,
): Line | undefined {
  const begins = ({ entry }: Line) =>
    nameOf(entry).toLocaleLowerCase().startsWith(letter.toLocaleLowerCase());
  return lines.slice(at + 1).find(begins) ?? lines.slice(0, at + 1).find(begins);
}

/** Which lines of the list in `listRef` are made. Undefined: all of them, and the `Tree` does the rest. */
export function useNear(
  listRef: { current: HTMLElement | null },
  lines: readonly Line[],
  kept: readonly unknown[],
  nameOf: (entry: Entry) => string,
): { near: Near | undefined; reveal: (id: string) => void } {
  const isLong = lines.length > ALL;
  const [span, setSpan] = useState<Span>({ from: 0, to: SEEN + MORE });
  // The one with the focus stays, or the keyboard would be nowhere after scrolling
  const [focused, setFocused] = useState<ThingId | undefined>(undefined);
  const wantedRef = useRef<ThingId | undefined>(undefined);
  const nowRef = useRef({ lines, nameOf });
  useLayoutEffect(() => {
    nowRef.current = { lines, nameOf };
  });
  const near = isLong ? nearIn(lines, span, [...kept, focused]) : undefined;

  const reveal = useCallback(
    (id: string): void => {
      const sizes = listRef.current === null ? undefined : sizesOf(listRef.current);
      const at = nowRef.current.lines.findIndex(({ entry }) => entry.id === id);
      if (sizes === undefined || at === -1) return;
      const { panel, top, row } = sizes;
      const y = top + at * row;
      if (y < 0) panel.scrollTop += y;
      else if (y + row > panel.clientHeight) panel.scrollTop += y + row - panel.clientHeight;
    },
    [listRef],
  );

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!isLong || list === null) return undefined;
    const look = (): void => {
      const sizes = sizesOf(list);
      if (sizes === undefined) return;
      const { panel, top, row } = sizes;
      const first = Math.max(0, Math.floor(-top / row / MORE) - 1) * MORE;
      const seen = panel.clientHeight === 0 ? SEEN : Math.ceil(panel.clientHeight / row);
      const to = first + (Math.ceil(seen / MORE) + 3) * MORE;
      setSpan((was: Span) => (was.from === first && was.to === to ? was : { from: first, to }));
    };
    const onFocus = ({ target }: FocusEvent): void => {
      const on = target instanceof Element ? target.closest<HTMLElement>('[data-item]') : null;
      const id = on?.dataset['item'];
      setFocused(nowRef.current.lines.find(({ entry }) => entry.id === id)?.entry.id);
    };
    /** The `Tree` knows only the lines that are made. */
    const onKeyDown = (event: KeyboardEvent): void => {
      const { target, key } = event;
      if (event.altKey || event.ctrlKey || event.metaKey || target instanceof HTMLInputElement)
        return;
      const on = target instanceof Element ? target.closest<HTMLElement>('[data-item]') : null;
      const { lines: all, nameOf: named } = nowRef.current;
      // A key that is held comes again before the line has the focus
      const now = wantedRef.current ?? on?.dataset['item'];
      const at = all.findIndex(({ entry }) => entry.id === now);
      if (at === -1) return;
      const isLetter = key.length === 1 && key !== ' ';
      const ways: Readonly<Record<string, number>> = {
        ArrowDown: Math.min(at + 1, all.length - 1),
        ArrowUp: Math.max(at - 1, 0),
        Home: 0,
        End: all.length - 1,
      };
      const to = isLetter ? startingWith(all, at, key, named) : all[ways[key] ?? -1];
      if (to === undefined && !isLetter) return;
      event.preventDefault();
      event.stopPropagation();
      if (to === undefined || to === all[at]) return;
      wantedRef.current = to.entry.id;
      setFocused(to.entry.id);
    };
    look();
    const { signal, abort } = stopping();
    const panel = list.closest('aside');
    const observer = new ResizeObserver(look);
    if (panel !== null) observer.observe(panel);
    panel?.addEventListener('scroll', look, { signal, passive: true });
    list.addEventListener('focusin', onFocus, { signal });
    list.addEventListener('keydown', onKeyDown, { signal, capture: true });
    return () => {
      abort();
      observer.disconnect();
    };
  }, [isLong, listRef]);

  // How many there are is said of all, and not only of those that are made
  useLayoutEffect(() => {
    if (near === undefined || listRef.current === null) return;
    const byId = new Map(
      lines
        .filter(({ entry }) => near.ids.has(entry.id))
        .map((line) => [String(line.entry.id), line]),
    );
    listRef.current.querySelectorAll<HTMLElement>('[role="treeitem"]').forEach((row) => {
      const line = byId.get(row.dataset['item'] ?? '');
      if (line === undefined) return;
      row.setAttribute('aria-posinset', String(line.place));
      row.setAttribute('aria-setsize', String(line.count));
    });
  });
  useEffect(() => {
    const wanted = lines.find(({ entry }) => entry.id === wantedRef.current)?.entry.id;
    // It may be gone by now
    if (wanted === undefined) wantedRef.current = undefined;
    const row =
      wanted === undefined || listRef.current === null ? undefined : rowIn(listRef.current, wanted);
    if (wanted === undefined || row === undefined) return;
    wantedRef.current = undefined;
    row.focus({ preventScroll: true });
    reveal(wanted);
  });
  return { near, reveal };
}
function stopping() {
  const stop = new AbortController();
  return { signal: stop.signal, abort: () => stop.abort() };
}
