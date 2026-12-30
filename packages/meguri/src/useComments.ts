/** The comments of the drawing: which ones are listed, which one is open, and the signs of them on the page that is shown. */
import type { Comment, CommentPlace, Page, Stage } from '@meguri-dev/core';
import { decisionOf, DRAFT_PIN } from '@meguri-dev/core/internal';

import { useEffect, useRef, useState } from '#jsx';

import { toggled, type Panels } from './panels';
import type { DiagramWords } from './words';

type Shown = {
  readonly comment: Comment;
  readonly sign: string;
  readonly page: Pick<Page, 'id' | 'name'>;
};
/** What the list is narrowed down to. */
type Sieve = {
  readonly text: string;
  /** The name of who wrote it, or answered. */
  readonly by: string | undefined;
  readonly settled: boolean;
  readonly everywhere: boolean;
};
const ALL: Sieve = { text: '', by: undefined, settled: false, everywhere: false };

export type Commenting = {
  /** Those in the list, with the number on their sign. */
  readonly shown: readonly Shown[];
  readonly open: string | undefined;
  /** Opens one, on its page. */
  readonly setOpen: (id: string | undefined, page?: string) => void;
  /** Where the one that is being written belongs. */
  readonly draft: CommentPlace | undefined;
  readonly setDraft: (place: CommentPlace | undefined) => void;
  /** Begins one at the chosen shape, or else asks for its place. */
  readonly begin: () => void;
  /** The same from anywhere, with the panel open. Missing where comments are only read. */
  readonly write: (() => void) | undefined;
  /** Whether there is nothing to read yet: about the one shape that is chosen, or else in the whole drawing. */
  readonly isNew: () => boolean;
  readonly sieve: Sieve;
  readonly setSieve: (change: Partial<Sieve>) => void;
};

const passes = ({ text, by, settled }: Sieve, comment: Comment, open?: string): boolean => {
  const all = [comment, ...comment.replies];
  const wanted = text.trim().toLocaleLowerCase();
  // What was just decided stays until it is closed, so that one sees where it went
  const isFresh = comment.id === open && decisionOf(comment) !== undefined;
  return (
    (settled || comment.done !== true || isFresh) &&
    (by === undefined || all.some((one) => one.by === by)) &&
    all.some((one) => `${one.by}\n${one.text}`.toLocaleLowerCase().includes(wanted))
  );
};

export type CommentingOptions = {
  readonly words: DiagramWords;
  /** Whether the panel is there. Without it the drawing is seen without signs. */
  readonly on: boolean;
  readonly setPanels: (change: (before: Panels) => Panels) => void;
};
export function useComments(
  stage: Stage | undefined,
  /** Without one, the signs stay where they are. */
  { author }: { readonly author?: string },
  { words, on, setPanels }: CommentingOptions,
): Commenting {
  const [open, setOpen] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState<CommentPlace | undefined>(undefined);
  const [sieve, setSieve] = useState<Sieve>(ALL);
  const pageId = stage?.editor.page().id;
  useEffect(() => {
    setDraft(undefined);
  }, [pageId]);
  const listed = (page: Page): Shown[] =>
    (page.comments ?? []).flatMap((comment, i) =>
      passes(sieve, comment, open) ? [{ comment, sign: String(i + 1), page }] : [],
    );
  const shownNow = (): Shown[] => (stage === undefined ? [] : listed(stage.editor.page()));
  const latestRef = useRef({ shownNow, open, draft, words });
  useEffect(() => {
    latestRef.current = { shownNow, open, draft, words };
  });
  const canMove = author !== undefined;
  useEffect(() => {
    if (!on || stage === undefined) return undefined;
    stage.pinsOn({
      pins() {
        const now = latestRef.current;
        const pins = now.shownNow().map(({ comment, sign }) => ({
          id: comment.id,
          on: comment.on,
          place: comment.place,
          sign,
          label: now.words.commentSign(sign, comment.by, comment.text),
          isOpen: comment.id === now.open,
        }));
        const { draft: place } = now;
        const label = now.words.commentText;
        return place === undefined
          ? pins
          : [...pins, { ...place, id: DRAFT_PIN, sign: DRAFT_PIN, label, isOpen: true }];
      },
      onPress(id) {
        if (id !== DRAFT_PIN) setOpen(id);
      },
      onMove: canMove
        ? (id, { on: thing, place }) =>
            stage.editor.comment((all) =>
              all.map((one) => (one.id === id ? { ...one, on: thing, place } : one)),
            )
        : undefined,
    });
    return () => {
      stage.pinsOn(undefined);
      if (stage.editor.state().tool === 'comment') stage.editor.set({ tool: 'select' });
      setDraft(undefined);
    };
  }, [stage, on, canMove]);
  useEffect(() => {
    const comment = stage?.editor.page().comments?.find(({ id }) => id === open);
    if (comment !== undefined) stage?.commands.showComment(comment);
  }, [stage, open]);
  // What is chosen in the panel shows on the drawing too
  useEffect(() => {
    stage?.editor.set({});
  }, [stage, open, draft, sieve]);
  const begin = (): void => {
    if (stage === undefined) return;
    const { editor } = stage;
    const [only, second] = editor.chosen();
    if (only?.kind === 'shape' && second === undefined)
      setDraft({ on: only.id, place: { x: 1, y: 0 } });
    else editor.set({ tool: editor.state().tool === 'comment' ? 'select' : 'comment' });
  };
  return {
    shown: sieve.everywhere ? (stage?.editor.diagram().pages ?? []).flatMap(listed) : shownNow(),
    open,
    setOpen(id, page) {
      if (page !== undefined && page !== pageId) stage?.editor.showPage(page);
      setOpen(id);
    },
    draft,
    setDraft,
    begin,
    write: canMove
      ? () => {
          if (!on) setPanels((before) => toggled(before, 'comments'));
          begin();
        }
      : undefined,
    isNew() {
      if (!canMove || stage === undefined) return false;
      const { editor } = stage;
      const all = editor.diagram().pages.flatMap(({ comments = [] }) => comments);
      const [only, second] = editor.chosen();
      return only?.kind === 'shape' && second === undefined
        ? !all.some(({ on: thing }) => thing === only.id)
        : all.length === 0;
    },
    sieve,
    setSieve: (change) => setSieve((before: Sieve) => ({ ...before, ...change })),
  };
}
