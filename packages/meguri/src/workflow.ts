/** What an app gives the editor for workflows of its own. */
import type { StepChange, WorkflowLine, WorkflowRules, WorkflowStep } from '@meguri-dev/core';

import type { ReactNode } from '#jsx';

export type WorkflowOptions = WorkflowRules & {
  /**
   * What stands in the format panel for the chosen step, or the chosen line between steps (which has no `kind`): fields of the app, that
   * pass on with `change` what was typed. Left out, each piece of its data has a field for text.
   */
  readonly settings?: (
    chosen: WorkflowStep | WorkflowLine,
    change: (change: StepChange) => void,
  ) => ReactNode;
};
