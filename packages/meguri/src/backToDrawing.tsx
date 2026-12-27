/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import type { FieldEvent } from './events';

type Props = { stage: Stage | undefined; title: string };
/** Only while nothing of the drawing is in sight: the way back to it. */
export function BackToDrawing({ stage, title }: Props) {
  if (stage?.commands.isLost() !== true) return null;
  return (
    <button
      type="button"
      className="meguri-back"
      onClick={({ currentTarget }: FieldEvent) => {
        // The button goes away now, and the keys are for the drawing
        const room = currentTarget instanceof Element ? currentTarget.parentElement : null;
        const drawing = room?.querySelector<HTMLElement>('.meguri-canvas');
        stage.commands.fit();
        drawing?.focus({ preventScroll: true });
      }}
    >
      {title}
    </button>
  );
}
