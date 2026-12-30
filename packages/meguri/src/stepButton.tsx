/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { stepStamp } from '@meguri-dev/core/internal';

import { useEffect, useRef, type ReactNode } from '#jsx';

import { cx } from './cx';
import { dragIn, holdList } from './dragIn';
import type { ClickEvent, PressEvent } from './events';
import type { Canvas } from './useCanvas';

export type StepButtonProps = {
  /** That of the `DiagramCanvas`, from `useCanvas`. */
  canvas: Canvas;
  /** The name of the kind of step, as `workflow` of the canvas has it. */
  kind: string;
  /** What is on the button. */
  children?: ReactNode;
  className?: string | undefined;
  /** What a press does in place of putting the step there, such as showing first what it is. Dragging still puts it there. */
  onPress?: (() => void) | undefined;
};

/** A button that puts a new step on a `DiagramCanvas`: with a press, or dragged to its place. It has the look that the app gives it. */
export function StepButton({ canvas, kind, children, className, onPress }: StepButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => (ref.current === null ? undefined : holdList(ref.current)), []);
  const { stage } = canvas;
  return (
    // oxlint-disable-next-line react/forbid-elements -- the app gives it its look
    <button
      ref={ref}
      type="button"
      className={cx('meguri-new-step', className)}
      onPointerDown={(event: PressEvent) => {
        const known = stage?.commands.stepKind(kind);
        if (stage === undefined || known === undefined) return;
        dragIn(event, {
          stage: () => stage,
          what: stepStamp(known, stage.editor.measure),
          onAdded: () => undefined,
        });
      }}
      onClick={({ detail }: ClickEvent) => {
        if (onPress !== undefined) {
          onPress();
          return;
        }
        canvas.add(kind);
        // After a press the next key is for the new step. Who uses the keyboard stays at the button
        if (detail !== 0) stage?.focus();
      }}
    >
      {children}
    </button>
  );
}
