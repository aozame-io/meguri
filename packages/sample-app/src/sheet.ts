/** A drawing of a flow that grows, step by step. */
import type { Diagram, StepData } from 'meguri/preact';

import { drawn } from './flow';

type Step = { readonly id: string; readonly kind: string; readonly data?: StepData };
type Line = {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly text?: string;
};
export const [START, END] = ['start', 'done'];
export function sheet() {
  const steps: Step[] = [{ id: START, kind: 'request' }];
  const lines: Line[] = [];
  return {
    add(kind: string, data: StepData): string {
      const id = `${kind}-${String(steps.length)}`;
      steps.push({ id, kind, data });
      return id;
    },
    join(from: string, to: string, text?: string): string {
      lines.push({
        id: `line-${String(lines.length)}`,
        from,
        to,
        ...(text !== undefined && { text }),
      });
      return from;
    },
    drawn: (): Diagram => drawn({ steps: [...steps, { id: END, kind: 'end' }], lines }),
  };
}
export type Sheet = ReturnType<typeof sheet>;
