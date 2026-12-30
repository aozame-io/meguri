/** What an app does with a `DiagramCanvas` from its own buttons and fields. */
import {
  type Diagram,
  type GridLook,
  type Stage,
  type StepChange,
  type WorkflowLine,
  type WorkflowProblem,
  type WorkflowStep,
  ThingId,
  sure,
} from '@meguri-dev/core';

import { useMemo, useState } from '#jsx';

export type Canvas = {
  /** The step that is chosen, or the line between steps (which has no `kind`). `undefined` while there is none, or more than one. */
  readonly chosen: WorkflowStep | WorkflowLine | undefined;
  /** What `check` of the workflow says is wrong. */
  readonly problems: readonly WorkflowProblem[];
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** Changes the chosen step or line. Data that is not named stays, and typing in one field is one step to undo. */
  readonly change: (change: StepChange) => void;
  /** Chooses a step or a line by its id, and moves the drawing so that it is seen. With nothing, none is chosen. */
  readonly choose: (id?: string) => void;
  /** Puts a new step of that kind on the page, as a press on its `StepButton` does. */
  readonly add: (kind: string) => void;
  /** Takes away what is chosen. */
  readonly remove: () => void;
  readonly undo: () => void;
  readonly redo: () => void;
  /** The lines behind the drawing, which what is moved keeps to while they are shown. They are in the file. */
  readonly grid: GridLook;
  /** Shows or hides them, or sets how far they are from each other. */
  readonly changeGrid: (change: Partial<GridLook>) => void;
  /** Into how many columns the form is divided. `undefined` in a drawing without one. */
  readonly columns: number | undefined;
  readonly changeColumns: (columns: number) => void;
  /** Shows the whole drawing. */
  readonly fit: () => void;
  /** The drawing as it is now. */
  readonly diagram: () => Diagram | undefined;
  /** All else that can be done with the drawing. `undefined` until it is on the page. */
  readonly stage: Stage | undefined;
  /** For `DiagramCanvas`, which says here what the others show. */
  readonly holder: CanvasHolder;
};
type CanvasHolder = {
  readonly hold: (stage: Stage | undefined) => void;
  readonly changed: () => void;
};

/** Joins a `DiagramCanvas` with the buttons and fields of the app around it. The component that calls it is drawn again when what they show has changed. */
export function useCanvas(): Canvas {
  const [stage, setStage] = useState<Stage | undefined>(undefined);
  const [, setVersion] = useState(0);
  const holder = useMemo(
    (): CanvasHolder => ({
      hold: setStage,
      changed() {
        setVersion((version: number) => version + 1);
      },
    }),
    [],
  );
  const { editor, commands } = stage ?? {};
  return {
    chosen: commands?.chosenStep(),
    problems: commands?.problems() ?? [],
    canUndo: editor?.canUndo() === true,
    canRedo: editor?.canRedo() === true,
    change(change) {
      const id = commands?.chosenStep()?.id;
      if (id === undefined) return;
      commands?.changeStep(id, change);
      // The drawing says so with its next frame. By then React has put the text of before back into a field with a `value`
      holder.changed();
    },
    choose(id) {
      editor?.select(id === undefined ? [] : [sure(ThingId, id)]);
      if (id !== undefined) commands?.show();
    },
    add(kind) {
      commands?.addStep(kind);
    },
    remove: () => commands?.remove(),
    undo: () => editor?.undo(),
    redo: () => editor?.redo(),
    grid: commands?.grid() ?? { shown: true, size: 10 },
    changeGrid(change) {
      commands?.changeGrid(change);
      holder.changed();
    },
    columns: commands?.formColumns(),
    changeColumns(columns) {
      commands?.changeFormColumns(columns);
      holder.changed();
    },
    fit: () => commands?.fit(),
    diagram: () => editor?.diagram(),
    stage,
    holder,
  };
}
