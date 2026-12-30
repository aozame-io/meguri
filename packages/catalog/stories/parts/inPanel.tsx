/** @jsxImportSource #jsx */
import { DiagramCanvas, sure, ThingId, useCanvas, type Diagram, type Stage } from 'meguri/preact';
import type { ComponentChildren } from 'preact';

import { useEffect } from '#hooks';

import type { DiagramWords } from '../../../meguri/src/words';
import { useWords } from './useWords';

import s from './parts.module.css';

/** A part by itself, as wide as in the editor. `rows` leaves the room around it that a section of the panel has. */
export function InPanel({
  rows = false,
  children,
}: {
  rows?: boolean;
  children: ComponentChildren;
}) {
  return (
    <div className={s['panel']}>
      {rows ? <div className={s['rows']}>{children}</div> : children}
    </div>
  );
}

type BesideProps = {
  label: string;
  diagram: Diagram;
  /** What is chosen at first, by id. */
  chosen?: readonly string[];
  children: (stage: Stage, words: DiagramWords) => ComponentChildren;
};
/** A part that works on a drawing, with that drawing beside it, and without the rest of the editor. */
export function BesideDrawing({ label, diagram, chosen, children }: BesideProps) {
  const canvas = useCanvas();
  const words = useWords();
  const { stage } = canvas;
  useEffect(() => {
    if (chosen !== undefined) stage?.editor.select(chosen.map((id) => sure(ThingId, id)));
  }, [stage, chosen]);
  return (
    <div className={s['beside']} data-part>
      <div className={s['drawing']}>
        <DiagramCanvas label={label} canvas={canvas} defaultDiagram={diagram} />
      </div>
      <InPanel>{stage === undefined ? null : children(stage, words)}</InPanel>
    </div>
  );
}
