/** The block of a document that is written in, and what is done with it. */
import { writeDiagram, type Diagram, type Stage } from '@meguri-dev/core';
import { rewrittenMarkdown } from '@meguri-dev/core/internal';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from '#jsx';

import { lexer, mdxLexer } from './lexer';
import {
  added,
  blocksOf,
  joined,
  sourceOf,
  split,
  withPlainEnds,
  written,
  type Block,
  type Blocks,
  type Lexer,
} from './markdownBlocks';
import { useLater } from './useLater';
import type { Field } from './writing';

/** How long the typing rests before the drawing follows. */
const REST = 300;

/** The block with the field, and where the caret goes as it appears. */
type Open = {
  readonly blocks: Blocks;
  readonly at: number;
  readonly start: number;
  readonly end: number;
  /** Another one for each field: the browser keeps what was typed in one. */
  readonly turn: number;
  /** The drawing before the first letter. Each text is read against it, so that half a word takes no page away. */
  readonly before: Diagram;
};
export type Writing = {
  /** Missing until what reads the text is loaded. */
  readonly all: readonly Block[] | undefined;
  /** Which of them is written in. */
  readonly at: number | undefined;
  readonly turn: number;
  readonly fieldRef: { current: HTMLTextAreaElement | null };
  readonly read: Lexer | undefined;
  /** Writes in this block, from this place on. */
  begin: (at: number, start?: number, end?: number) => void;
  /** Adds a block after that one, or before the first for -1, and writes in it. */
  add: (after: number, text?: string, start?: number, end?: number) => void;
  /** Another text in a block, without writing in it. */
  change: (at: number, text: string) => void;
  /** Two blocks instead of the one that is written in. */
  part: (parts: readonly [string, string]) => void;
  /** Joins the block that is written in to the one before it. */
  merge: () => void;
  /** Puts another text in the field. The browser can take it back like a letter. */
  put: (field: Field) => void;
  /** What was typed goes into the drawing, now or after a rest. */
  write: () => void;
  writeSoon: () => void;
  /** Nothing is written in any more. */
  end: () => void;
};

/** How many are alike, from the first one on. */
function same(count: number, isAlike: (i: number) => boolean): number {
  const first = Array.from({ length: count }, (_, i) => isAlike(i)).indexOf(false);
  return first === -1 ? count : first;
}
/** Sets the text of a field so that Ctrl+Z in it goes back to the one before. */
function putInto(field: HTMLTextAreaElement, { text, start, end }: Field): void {
  const old = field.value;
  const limit = Math.min(old.length, text.length);
  const head = same(limit, (i) => old[i] === text[i]);
  const tail = same(limit - head, (i) => old.at(-1 - i) === text.at(-1 - i));
  if (old !== text) {
    field.focus();
    field.setSelectionRange(head, old.length - tail);
    const now = text.slice(head, text.length - tail);
    // oxlint-disable-next-line typescript/no-deprecated -- nothing else puts a text into a field that Ctrl+Z takes back
    const isDone = document.execCommand(now === '' ? 'delete' : 'insertText', false, now);
    if (!isDone || field.value !== text) field.value = text;
  }
  field.setSelectionRange(start, end);
}

export function useWriting(stage: Stage, diagram: Diagram): Writing {
  const { editor } = stage;
  const read = useLater(diagram.markdown?.isMdx ? mdxLexer : lexer);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState<Open | undefined>(undefined);
  const openRef = useRef<Open | undefined>(undefined);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** Each field, and each step that can be undone, has a number of its own. */
  const turnRef = useRef(0);
  /** The drawing as this wrote it last. */
  const ownRef = useRef<Diagram | undefined>(undefined);
  const source = useMemo(() => withPlainEnds(writeDiagram(diagram, 'md')), [diagram]);
  const resting = useMemo(() => read && blocksOf(source, read), [source, read]);
  const blocks = open?.blocks ?? resting;

  const show = (next: Open | undefined): void => {
    openRef.current = next;
    setOpen(next);
  };
  /** The blocks with what is in the field. */
  const typed = (): Blocks | undefined => {
    const now = openRef.current;
    const field = fieldRef.current;
    return now && field ? written(now.blocks, now.at, field.value) : now?.blocks;
  };
  const put = (next: Blocks, { before, turn }: Pick<Open, 'before' | 'turn'>): void => {
    const text = sourceOf(next);
    if (text === withPlainEnds(writeDiagram(editor.diagram(), 'md'))) return;
    editor.editAll(() => rewrittenMarkdown(before, text), `block ${String(turn)}`);
    ownRef.current = editor.diagram();
  };
  const write = (): void => {
    clearTimeout(timerRef.current);
    if (timerRef.current === undefined) return;
    timerRef.current = undefined;
    const now = openRef.current;
    const next = typed();
    if (now === undefined || next === undefined) return;
    openRef.current = { ...now, blocks: next };
    put(next, now);
  };
  /** One step of its own. */
  const putAtOnce = (next: Blocks): void => {
    turnRef.current += 1;
    put(next, { before: editor.diagram(), turn: turnRef.current });
  };
  /** Goes on in another field. */
  const turnTo = (next: Blocks, at: number, start: number, end = start): void => {
    turnRef.current += 1;
    const before = editor.diagram();
    ownRef.current = before;
    show({ blocks: next, at, start, end, turn: turnRef.current, before });
  };
  const nowOrResting = (): Blocks | undefined => {
    write();
    return typed() ?? resting;
  };

  // At once: the next letter may already come
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (open === undefined || field === null) return;
    field.value = open.blocks.all[open.at]?.text ?? '';
    field.focus({ preventScroll: true });
    field.setSelectionRange(open.start, open.end);
    field.scrollIntoView({ block: 'nearest' });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- only for another field: what is typed in one stays there
  }, [open?.turn]);
  useEffect(() => {
    // Undo, or another drawing: the text that is written in is no longer there
    // `diagram` can be one behind: whoever types fast has written the next one before this runs
    if (openRef.current === undefined || ownRef.current === editor.diagram()) return;
    clearTimeout(timerRef.current);
    timerRef.current = undefined;
    show(undefined);
  }, [editor, diagram]);
  const writeRef = useRef(write);
  useLayoutEffect(() => {
    writeRef.current = write;
  });
  // What was typed last is not lost when the document closes at once
  useEffect(() => () => writeRef.current(), []);

  return {
    all: blocks?.all,
    at: open?.at,
    turn: open?.turn ?? 0,
    fieldRef,
    read,
    begin(at, start, end) {
      const next = nowOrResting();
      const block = next?.all[at];
      if (next === undefined || block === undefined) return;
      const place = Math.min(start ?? block.text.length, block.text.length);
      turnTo(next, at, place, end);
    },
    add(after, text = '', start = text.length, end = start) {
      const next = nowOrResting();
      if (next === undefined) return;
      const more = added(next, after, text);
      putAtOnce(more);
      turnTo(more, after + 1, start, end);
    },
    change(at, text) {
      const next = nowOrResting();
      if (next === undefined) return;
      const more = written(next, at, text);
      putAtOnce(more);
      if (openRef.current !== undefined) show({ ...openRef.current, blocks: more });
    },
    part(parts) {
      const next = nowOrResting();
      const at = openRef.current?.at;
      if (next === undefined || at === undefined) return;
      const more = split(next, at, parts);
      putAtOnce(more);
      turnTo(more, at + 1, 0);
    },
    merge() {
      const next = nowOrResting();
      const at = openRef.current?.at;
      const one = next && at !== undefined ? joined(next, at) : undefined;
      if (one === undefined || at === undefined) return;
      putAtOnce(one.blocks);
      turnTo(one.blocks, at - 1, one.caret);
    },
    put(field) {
      if (fieldRef.current === null) return;
      putInto(fieldRef.current, field);
      fieldRef.current.dispatchEvent(new Event('input', { bubbles: true }));
    },
    write,
    writeSoon() {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(write, REST);
    },
    end() {
      write();
      show(undefined);
    },
  };
}
