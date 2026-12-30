/**
 * The two fields that a cell is written in: one over the cell itself, and the one above the table with room for a long sum. The
 * one over the cell has the keyboard all the time, so that the first letter goes into it, also one that is still converted.
 */
import { CARRIED_KIND, isFormula, spotName, textAt } from '@meguri-dev/core/later';

import { useCallback, useLayoutEffect, useRef, useState } from '#jsx';

import { roomOf, type Place } from './cellsPlaces';
import type { CellsDone } from './useCells';
import { isField, keysOn, type Mode, type WriterGiven } from './writerKeys';

export type Writer = ReturnType<typeof useWriter>;

/** The room of the field over a cell. */
const MOST_ROOM = 560;
const spotOf = (done: CellsDone, { line, column }: Place): string =>
  spotName({ row: done.rowAt(line), column });

/** `wholeRef` holds both of the fields. */
export function useWriter(
  wholeRef: { readonly current: HTMLDivElement | null },
  done: CellsDone,
  given: WriterGiven,
) {
  const writingRef = useRef<{ mode: Mode; before: string } | undefined>(undefined);
  const [writing, setWriting] = useState(false);
  /** The column that Tab began in: Enter goes back to it. */
  const beganRef = useRef<number | undefined>(undefined);
  /** The name of the cells that were pressed last, in the sum that is written. */
  const pointedRef = useRef<{ start: number; end: number } | undefined>(undefined);

  const fieldOf = useCallback(
    (which: 'cell' | 'content'): HTMLTextAreaElement | null =>
      wholeRef.current?.querySelector(`[data-writer="${which}"] textarea`) ?? null,
    [wholeRef],
  );
  /** The one with the caret. */
  const field = (): HTMLTextAreaElement | null => {
    const [cell, content] = [fieldOf('cell'), fieldOf('content')];
    return content !== null && content === content.ownerDocument.activeElement ? content : cell;
  };
  const focus = useCallback((): void => fieldOf('cell')?.focus({ preventScroll: true }), [fieldOf]);
  /** The other field says the same, and the one over the cell has room for it. */
  const follow = (): void => {
    const [from, cell, content] = [field(), fieldOf('cell'), fieldOf('content')];
    if (from === null || cell === null || content === null) return;
    const other = from === cell ? content : cell;
    if (other.value !== from.value) other.value = from.value;
    const lines = from.value.split('\n');
    const room = Math.max(0, ...lines.map(roomOf));
    cell.style.width = `${String(Math.min(MOST_ROOM, room + 12))}px`;
    cell.style.height = `${String(Math.min(12, lines.length) * 18 + 8)}px`;
  };
  const begin = (mode: Mode): void => {
    if (given.readOnly || writingRef.current !== undefined) return;
    const now = done.fresh();
    writingRef.current = { mode, before: textAt(now.cells, now.spot.row, now.spot.column) };
    pointedRef.current = undefined;
    setWriting(true);
    follow();
  };
  /** Takes what was typed. Without anything typed nothing happens. */
  const end = (takes: boolean, isForAll = false): void => {
    const begun = writingRef.current;
    if (begun === undefined) return;
    const text = field()?.value ?? begun.before;
    writingRef.current = undefined;
    setWriting(false);
    if (takes && (text !== begun.before || isForAll)) done.enter(text, isForAll);
  };
  const onKey = (event: KeyboardEvent): void =>
    keysOn({
      done,
      given,
      isWriting: () => writingRef.current,
      field,
      fieldOf,
      focus,
      follow,
      begin,
      end,
      beganRef,
    })(event);
  const onCopy = (event: ClipboardEvent): void => {
    if (event.target !== fieldOf('cell') || writingRef.current !== undefined) return;
    const { clipboardData: board } = event;
    if (board === null) return;
    event.preventDefault();
    if (event.type === 'paste') {
      if (!given.readOnly) done.paste(board.getData('text/plain'), board.getData(CARRIED_KIND));
      return;
    }
    const { text, own } = done.copied();
    board.setData('text/plain', text);
    board.setData(CARRIED_KIND, own);
    if (event.type === 'cut' && !given.readOnly) done.clear();
  };

  const nowRef = useRef({ onKey, onCopy, begin, follow, end });
  useLayoutEffect(() => {
    nowRef.current = { onKey, onCopy, begin, follow, end };
  });
  const { spot, cells } = done;
  const text = textAt(cells, spot.row, spot.column);
  useLayoutEffect(() => {
    if (writing) return;
    const [cell, content] = [fieldOf('cell'), fieldOf('content')];
    if (content !== null) content.value = text;
    if (cell === null) return;
    cell.value = text;
    cell.style.width = '';
    cell.style.height = '';
    // The next letter takes the place of all of it
    if (cell === cell.ownerDocument.activeElement) cell.select();
  }, [fieldOf, writing, text, spot.row, spot.column]);
  // Not after it is seen: a key that is pressed right then would be lost
  useLayoutEffect(() => {
    const whole = wholeRef.current;
    if (whole === null) return undefined;
    const gone = new AbortController();
    const { signal } = gone;
    const now = () => nowRef.current;
    whole.addEventListener('keydown', (event) => now().onKey(event), { signal });
    ['copy', 'cut', 'paste'].forEach((kind) =>
      whole.addEventListener(
        kind,
        (event) => {
          if (event instanceof ClipboardEvent) now().onCopy(event);
        },
        { signal },
      ),
    );
    whole.addEventListener(
      'input',
      ({ target }) => {
        if (!isField(target)) return;
        now().begin(target.closest('[data-writer="cell"]') === null ? 'edit' : 'type');
        now().follow();
      },
      { signal },
    );
    whole.addEventListener(
      'focusin',
      ({ target }) => {
        if (target === fieldOf('cell') && writingRef.current === undefined)
          fieldOf('cell')?.select();
      },
      { signal },
    );
    whole.addEventListener(
      'focusout',
      ({ target, relatedTarget }) => {
        // Another window may have the keyboard for a while
        if (isField(target) && !isField(relatedTarget) && document.hasFocus()) now().end(true);
      },
      { signal },
    );
    const cell = fieldOf('cell');
    // The frameworks spell these each in its own way
    cell?.setAttribute('spellcheck', 'false');
    cell?.setAttribute('autocapitalize', 'off');
    const { activeElement } = document;
    const isFree = activeElement === null || activeElement === document.body;
    // On a phone the keyboard would cover half of the table
    if (isFree && matchMedia('(pointer: fine)').matches) focus();
    return () => gone.abort();
  }, [wholeRef, fieldOf, focus]);

  return {
    isWriting: writing,
    focus,
    begin(): void {
      focus();
      begin('edit');
      const cell = fieldOf('cell');
      cell?.setSelectionRange(cell.value.length, cell.value.length);
    },
    commit: () => end(true),
    /** Copies as Ctrl+C does. The browser lets a menu do that too. */
    copy(isCut: boolean): void {
      focus();
      // oxlint-disable-next-line typescript/no-deprecated -- the only way to the same event as the key, with both kinds of data
      document.execCommand(isCut ? 'cut' : 'copy');
    },
    /** Whether a cell that is pressed now goes into the sum that is written. */
    mayPoint(): boolean {
      const from = field();
      if (writingRef.current === undefined || from === null) return false;
      const { value, selectionStart: at } = from;
      if (!isFormula(value.normalize('NFKC')) && value !== '=' && value !== '＝') return false;
      return (
        pointedRef.current?.end === at ||
        /[(,;+\-*/^&=<>（，＋＊／＝]\s*$/u.test(value.slice(0, at))
      );
    },
    /** Writes the name of these cells into the sum, in place of the last ones that were pressed. */
    point(at: Place, to: Place): void {
      const from = field();
      if (from === null) return;
      const isSame = at.line === to.line && at.column === to.column;
      const first = { line: Math.min(at.line, to.line), column: Math.min(at.column, to.column) };
      const other = { line: Math.max(at.line, to.line), column: Math.max(at.column, to.column) };
      const name = isSame ? spotOf(done, at) : `${spotOf(done, first)}:${spotOf(done, other)}`;
      const caret = from.selectionStart;
      const { start, end: stop } =
        pointedRef.current?.end === caret
          ? pointedRef.current
          : { start: caret, end: from.selectionEnd };
      from.setRangeText(name, start, stop, 'end');
      pointedRef.current = { start, end: start + name.length };
      follow();
    },
  };
}
