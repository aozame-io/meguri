import { DiagramView, formOf, workflowOf, type Diagram } from 'meguri/react';
import { useMemo, useState, type CSSProperties } from 'react';

import { Field } from './Field';
import { rulesFor, wayOf, type Answers } from './flow';

/** The types of React do not know names of our own. */
const custom = (values: Record<`--${string}`, number>) => values as CSSProperties;

/** What was sent, with the form and the flow of that moment: a later change of these is only for the next request. */
type Sent = { form: Diagram; flow: Diagram; answers: Answers };

function Progress({ sent: { form, flow, answers }, onAgain }: { sent: Sent; onAgain: () => void }) {
  const [approvals, setApprovals] = useState(0);
  const { states, waitsFor } = useMemo(
    () => wayOf(flow, answers, approvals),
    [flow, answers, approvals],
  );
  return (
    <>
      <dl>
        {formOf(form).fields.map(({ id, text }) => (
          <div key={id}>
            <dt>{text}</dt>
            <dd>{answers[id]}</dd>
          </div>
        ))}
      </dl>
      <p role="status">{waitsFor === undefined ? 'It is approved.' : `Waits for: ${waitsFor}`}</p>
      <div>
        <button
          type="button"
          disabled={waitsFor === undefined}
          onClick={() => setApprovals(approvals + 1)}
        >
          Approve
        </button>{' '}
        <button type="button" onClick={onAgain}>
          New request
        </button>
      </div>
      <DiagramView label="How far the request is" diagram={flow} states={states} />
    </>
  );
}

export function Request({ form, flow }: { form: Diagram; flow: Diagram }) {
  const [sent, setSent] = useState<Sent>();
  const { columns, fields } = useMemo(() => formOf(form), [form]);
  const [problem] = useMemo(() => rulesFor(form).check?.(workflowOf(flow)) ?? [], [form, flow]);
  if (sent !== undefined) return <Progress sent={sent} onAgain={() => setSent(undefined)} />;
  if (problem !== undefined) return <p>The flow is not ready: {problem.text}</p>;
  return (
    <form
      className="form"
      style={custom({ '--columns': columns })}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const answers = fields.map(({ id }) => [id, String(data.get(id) ?? '')]);
        setSent({ form, flow, answers: Object.fromEntries(answers) });
      }}
    >
      {fields.map((field) => (
        <div key={field.id} style={custom({ '--span': field.span })}>
          <Field field={field} />
        </div>
      ))}
      <button type="submit">Send</button>
    </form>
  );
}
