import {
  DiagramView,
  workflowOf,
  type Diagram,
  type StepState,
  type WorkflowStep,
} from 'meguri/react';
import { useMemo, useState } from 'react';

import { check, PEOPLE } from './flow';

const PASSED: StepState = { stroke: '#2d7600', strokeWidth: 2 };
const DONE: StepState = { fill: '#d5e8d4', stroke: '#2d7600', says: 'Done' };
const WAITING: StepState = { fill: '#fff2cc', stroke: '#9a6700', strokeWidth: 3, says: 'Waiting' };

/** How the steps and lines look that a claim has gone through, and the step that it waits at. On your server this comes from there. */
function wayOf(diagram: Diagram, amount: number, approvals: number) {
  const { steps, lines } = workflowOf(diagram);
  const looks: Record<string, StepState> = {};
  let left = approvals;
  let now = steps.find(({ kind }) => kind === 'request');
  while (now !== undefined && !Object.hasOwn(looks, now.id)) {
    const step = now;
    if (step.kind === 'approval' && left === 0) {
      looks[step.id] = WAITING;
      return { looks, waits: step };
    }
    if (step.kind === 'approval') left -= 1;
    const answer = amount > Number(step.data['over']) ? 'Yes' : 'No';
    const line = lines.find(
      ({ from, text }) => from === step.id && (step.kind !== 'condition' || text === answer),
    );
    looks[step.id] = DONE;
    if (line !== undefined) looks[line.id] = PASSED;
    now = steps.find(({ id }) => id === line?.to);
  }
  return { looks, waits: undefined };
}

export function Claim({ diagram }: { diagram: Diagram }) {
  const [amount, setAmount] = useState(1200);
  const [approvals, setApprovals] = useState(1);
  const [pressed, setPressed] = useState<string>();
  const problems = useMemo(() => check?.(workflowOf(diagram)) ?? [], [diagram]);
  const { looks, waits } = useMemo(
    () => wayOf(diagram, amount, approvals),
    [diagram, amount, approvals],
  );
  if (problems.length > 0) return <p>The flow is not ready: {problems[0]?.text}</p>;
  const nameOf = (step?: WorkflowStep) =>
    Object.entries(PEOPLE).find(([id]) => id === step?.data['approver'])?.[1];
  const step = workflowOf(diagram).steps.find(({ id }) => id === pressed);
  return (
    <>
      <p>
        <label>
          Amount{' '}
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(event) => {
              setAmount(event.currentTarget.valueAsNumber || 0);
              setApprovals(0);
            }}
          />
        </label>
      </p>
      <p role="status">
        {waits === undefined ? 'It is paid.' : `It waits for: ${nameOf(waits) ?? ''}`}
      </p>
      <p>
        <button
          type="button"
          disabled={waits === undefined}
          onClick={() => setApprovals(approvals + 1)}
        >
          Approve
        </button>{' '}
        <button type="button" onClick={() => setApprovals(0)}>
          Start again
        </button>
      </p>
      <DiagramView
        label="How far the claim is"
        diagram={diagram}
        states={looks}
        onPress={({ id }) => setPressed(id)}
      />
      <p role="status">
        {step === undefined
          ? 'Press a step to read more about it.'
          : [step.text, looks[step.id]?.says ?? 'Not yet', nameOf(step)].filter(Boolean).join(', ')}
      </p>
    </>
  );
}
