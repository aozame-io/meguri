/** What people say about places of a page. It is no part of the drawing: no picture has it, and undo leaves it. */
import type { CommentId, ThingId } from './brands';
import type { Point } from './canvas/geometry';

/** What a remark is in the talk, where that is to be found again: what was decided and why, or what speaks against it. */
export const STANDINGS = ['decision', 'objection'] as const;
export type Standing = (typeof STANDINGS)[number];
export type Remark = {
  readonly id: CommentId;
  /** The name of who wrote it, as the app gave it. */
  readonly by: string;
  /** When, as in `2026-12-24T09:30:00.000Z`. */
  readonly at: string;
  readonly text: string;
  /** Left out, it is only something that was said. */
  readonly as?: Standing | undefined;
  /** Whether it was put in other words since then. */
  readonly edited?: boolean | undefined;
};
export type CommentPlace = {
  /** The shape that it goes with. */
  readonly on?: ThingId | undefined;
  /** On that shape as parts of its width and height; without one, on the sheet. */
  readonly place: Point;
};
export type Comment = Remark &
  CommentPlace & {
    /** What it asked for is settled. */
    readonly done?: boolean | undefined;
    readonly replies: readonly Remark[];
  };

/** What was decided in the end. An earlier decision is what was said before it. */
export const decisionOf = (comment: Comment): Remark | undefined =>
  [comment, ...comment.replies].findLast((one) => one.as === 'decision');
