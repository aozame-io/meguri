/** What the keys do in a table: they go from cell to cell, and in the field of one they write. */
import { MOST, type Stage } from '@meguri-dev/core';
import { isComposing } from '@meguri-dev/core/internal';
import { textAt } from '@meguri-dev/core/later';

import type { Place } from './cellsPlaces';
import type { CellsDone } from './useCells';

/** `type` began with a letter, so that an arrow goes on to the next cell. In `edit` it moves the caret. */
export type Mode = 'type' | 'edit';
export type WriterGiven = {
  editor: Stage['editor'];
  readOnly: boolean;
  onSave: (() => void) | undefined;
};
/** The rows of a screen. */
const SCREEN = 20;
const STEPS: Readonly<Record<string, readonly [down: number, across: number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  PageUp: [-SCREEN, 0],
  PageDown: [SCREEN, 0],
};
export const isField = (target: EventTarget | null): target is HTMLTextAreaElement =>
  target instanceof HTMLTextAreaElement && target.closest('[data-writer]') !== null;

type Around = {
  done: CellsDone;
  given: WriterGiven;
  /** Nothing while no cell is written in. */
  isWriting: () => { readonly mode: Mode } | undefined;
  /** The field with the caret, and each of the two. */
  field: () => HTMLTextAreaElement | null;
  fieldOf: (which: 'cell' | 'content') => HTMLTextAreaElement | null;
  focus: () => void;
  follow: () => void;
  begin: (mode: Mode) => void;
  end: (takes: boolean, isForAll?: boolean) => void;
  /** The column that Tab began in: Enter goes back to it. */
  beganRef: { current: number | undefined };
};
export function keysOn(around: Around): (event: KeyboardEvent) => void {
  const { done, given, isWriting, field, fieldOf, focus, follow, begin, end, beganRef } = around;
  const last = (): Place => ({
    line: given.readOnly ? Math.max(0, done.fresh().lines - 1) : MOST.rows - 1,
    column: given.readOnly ? Math.max(0, done.fresh().width - 1) : MOST.columns - 1,
  });
  const within = ({ line, column }: Place): Place => ({
    line: Math.min(last().line, Math.max(0, line)),
    column: Math.min(last().column, Math.max(0, column)),
  });
  /** To the end of the cells with something in them, or over the empty ones to the next. */
  const farFrom = (from: Place, [down, across]: readonly [number, number]): Place => {
    const isRow = down !== 0;
    const by = isRow ? down : across;
    const size = isRow ? done.fresh().lines : done.fresh().width;
    const start = isRow ? from.line : from.column;
    const has = (at: number): boolean =>
      at >= 0 &&
      at < size &&
      (isRow
        ? textAt(done.fresh().cells, done.fresh().rowAt(at), from.column)
        : textAt(done.fresh().cells, done.fresh().rowAt(from.line), at)) !== '';
    const ahead = Array.from({ length: by < 0 ? start : Math.max(0, size - 1 - start) }, (_, i) =>
      by < 0 ? start - 1 - i : start + 1 + i,
    );
    const stop = by < 0 ? 0 : Math.max(start, size - 1);
    const runs = has(start) && has(start + by);
    const found = runs ? ahead.find((at) => !has(at + by)) : ahead.find(has);
    return isRow ? { ...from, line: found ?? stop } : { ...from, column: found ?? stop };
  };
  const go = (to: Place, extends_ = false): void => {
    const place = within(to);
    if (extends_) done.choose(done.fresh().chosen.at, place);
    else done.choose(place);
  };
  const enterDown = (isBack: boolean): void => {
    const { line, column } = done.fresh().chosen.at;
    go({ line: line + (isBack ? -1 : 1), column: beganRef.current ?? column });
    beganRef.current = undefined;
  };
  const tabOn = (isBack: boolean): void => {
    const { line, column } = done.fresh().chosen.at;
    beganRef.current ??= column;
    go({ line, column: column + (isBack ? -1 : 1) });
  };
  const save = (): void => {
    end(true);
    given.onSave?.();
  };

  /** A key while something is written. Says whether that is all of it. */
  const writeKey = (event: KeyboardEvent, held: boolean): boolean => {
    const { key, shiftKey, altKey } = event;
    const from = field();
    if (key === 'Enter' && altKey && from !== null) {
      from.setRangeText('\n', from.selectionStart, from.selectionEnd, 'end');
      follow();
    } else if (key === 'Enter' && held) end(true, true);
    else if (key === 'Enter') {
      end(true);
      enterDown(shiftKey);
    } else if (key === 'Tab') {
      end(true);
      tabOn(shiftKey);
    } else if (key === 'Escape') end(false);
    else if (key.startsWith('Arrow')) {
      // In a sum the arrows go through it
      const isTyped = isWriting()?.mode === 'type' && from?.value.startsWith('=') === false;
      const step = STEPS[key];
      if (!isTyped || step === undefined || held || shiftKey || altKey) return false;
      end(true);
      go({
        line: done.fresh().chosen.at.line + step[0],
        column: done.fresh().chosen.at.column + step[1],
      });
    } else return false;
    focus();
    return true;
  };
  const moveKey = ({ key, shiftKey }: KeyboardEvent, held: boolean): boolean => {
    const from = shiftKey ? done.fresh().chosen.to : done.fresh().chosen.at;
    const step = STEPS[key];
    if (step !== undefined)
      go(
        held ? farFrom(from, step) : { line: from.line + step[0], column: from.column + step[1] },
        shiftKey,
      );
    else if (key === 'Home') go({ line: held ? 0 : from.line, column: 0 }, shiftKey);
    else if (key === 'End')
      go(
        { line: held ? done.fresh().lines - 1 : from.line, column: done.fresh().width - 1 },
        shiftKey,
      );
    else return false;
    beganRef.current = undefined;
    return true;
  };
  const restKey = (event: KeyboardEvent, held: boolean): boolean => {
    const { shiftKey } = event;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'Tab') {
      // At the edge it goes on to the rest of the page, for whoever has only a keyboard
      if (shiftKey && done.fresh().chosen.at.column === 0) return false;
      tabOn(shiftKey);
      return true;
    }
    if (key === 'Enter') {
      enterDown(shiftKey);
      return true;
    }
    if (event.altKey) return false;
    if (moveKey(event, held)) return true;
    if (held && key === 'a') {
      done.choose(
        { line: 0, column: 0 },
        { line: Math.max(0, done.fresh().lines - 1), column: Math.max(0, done.fresh().width - 1) },
        true,
      );
      return true;
    }
    if (given.readOnly) return false;
    if (key === 'F2') {
      begin('edit');
      const cell = fieldOf('cell');
      cell?.setSelectionRange(cell.value.length, cell.value.length);
    } else if (key === 'Delete' || key === 'Backspace') done.clear();
    else if (held && key === 'd') done.fill();
    else if (held && (key === 'y' || (key === 'z' && shiftKey))) given.editor.redo();
    else if (held && key === 'z') given.editor.undo();
    else return false;
    return true;
  };
  return (event) => {
    if (!isField(event.target)) return;
    const held = (event.ctrlKey || event.metaKey) && !event.altKey;
    const letter = event.key.toLowerCase();
    // “Open” and “Save as” are for the app around it. What is typed is not lost with them
    if (held && !isComposing(event) && (letter === 'o' || (letter === 's' && event.shiftKey))) {
      end(true);
      return;
    }
    // The editor behind has keys of its own
    event.stopPropagation();
    if (isComposing(event)) return;
    if (held && letter === 's' && !event.shiftKey) {
      event.preventDefault();
      save();
      return;
    }
    const isAbove = event.target === fieldOf('content');
    if (isWriting() !== undefined) {
      if (writeKey(event, held)) event.preventDefault();
    } else if (!isAbove) {
      if (restKey(event, held)) event.preventDefault();
    } else if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      focus();
    }
  };
}
