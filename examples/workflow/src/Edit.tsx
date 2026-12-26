import { UiProvider } from '@najimu/ui/react';
import { DiagramEditor, type Diagram, type WorkflowOptions } from 'meguri/react';

import { check, joins, PEOPLE, STEPS } from './flow';

const workflow: WorkflowOptions = {
  steps: STEPS,
  joins,
  check,
  settings(chosen, change) {
    if (!('kind' in chosen)) return null;
    if (chosen.kind === 'approval')
      return (
        <label>
          Who approves{' '}
          <select
            value={chosen.data['approver'] ?? ''}
            onChange={(event) => change({ data: { approver: event.currentTarget.value } })}
          >
            <option value="">Nobody yet</option>
            {Object.entries(PEOPLE).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      );
    if (chosen.kind === 'condition')
      return (
        <label>
          Yes for more than{' '}
          <input
            type="number"
            min={0}
            value={chosen.data['over'] ?? ''}
            onChange={(event) => change({ data: { over: event.currentTarget.value } })}
          />
        </label>
      );
    return null;
  },
};

type Props = { diagram: Diagram; onChange: (diagram: Diagram) => void };
export default function Edit({ diagram, onChange }: Props) {
  return (
    <UiProvider theme="system">
      <DiagramEditor
        label="How expenses are approved"
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
      />
    </UiProvider>
  );
}
