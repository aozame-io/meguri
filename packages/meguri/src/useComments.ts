/** The comments of the page that is shown: which one is open, and the signs of them on the drawing. */
import type { Comment, CommentPlace, Stage } from '@meguri-dev/core';

import { useEffect, useRef, useState } from '#jsx';

import type { DiagramWords } from './words';

type Shown = { readonly comment: Comment; readonly sign: string };
export type Commenting = {
  /** Those in the list, with the number on their sign. */
  readonly shown: readonly Shown[];
  readonly open: string | undefined;
  readonly setOpen: (id: string | undefined) => void;
  /** Where the one that is being written belongs. */
  readonly draft: CommentPlace | undefined;
  readonly setDraft: (place: CommentPlace | undefined) => void;
  /** Begins one at the chosen shape, or else asks for its place. */
  readonly begin: () => void;
  readonly settled: boolean;
  readonly setSettled: (on: boolean) => void;
};

const DRAFT = '+';

/** `on`: whether the panel is there. Without it the drawing is seen without signs. */
export function useComments(
  stage: Stage | undefined,
  words: DiagramWords,
  on: boolean,
): Commenting {
  const [open, setOpen] = useState<string | undefined>(undefined);
  const [draft, setDraft] = useState<CommentPlace | undefined>(undefined);
  const [settled, setSettled] = useState(false);
  const pageId = stage?.editor.page().id;
  useEffect(() => {
    setDraft(undefined);
  }, [pageId]);
  const shownNow = (): Shown[] =>
    (stage?.editor.page().comments ?? []).flatMap((comment, i) =>
      settled || comment.done !== true ? [{ comment, sign: String(i + 1) }] : [],
    );
  const latestRef = useRef({ shownNow, open, draft, words });
  useEffect(() => {
    latestRef.current = { shownNow, open, draft, words };
  });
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
          : [...pins, { ...place, id: DRAFT, sign: DRAFT, label, isOpen: true }];
      },
      onPress(id) {
        if (id !== DRAFT) setOpen(id);
      },
    });
    return () => {
      stage.pinsOn(undefined);
      if (stage.editor.state().tool === 'comment') stage.editor.set({ tool: 'select' });
      setDraft(undefined);
    };
  }, [stage, on]);
  useEffect(() => {
    const comment = stage?.editor.page().comments?.find(({ id }) => id === open);
    if (comment !== undefined) stage?.commands.showComment(comment);
  }, [stage, open]);
  // What is chosen in the panel shows on the drawing too
  useEffect(() => {
    stage?.editor.set({});
  }, [stage, open, draft, settled]);
  return {
    shown: shownNow(),
    open,
    setOpen,
    draft,
    setDraft,
    begin() {
      if (stage === undefined) return;
      const { editor } = stage;
      const [only, second] = editor.chosen();
      if (only?.kind === 'shape' && second === undefined)
        setDraft({ on: only.id, place: { x: 1, y: 0 } });
      else editor.set({ tool: editor.state().tool === 'comment' ? 'select' : 'comment' });
    },
    settled,
    setSettled,
  };
}
