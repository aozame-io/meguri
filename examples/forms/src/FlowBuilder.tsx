import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type StepData,
} from 'meguri/react';
import { useMemo } from 'react';

import { numbersIn, PEOPLE, rulesFor, saysOf, STEPS } from './flow';

type SettingsProps = { canvas: Canvas; form: Diagram };
function Settings({ canvas, form }: SettingsProps) {
  const { chosen, change, problems, choose } = canvas;
  if (chosen === undefined)
    return (
      <>
        <p>Drag a step onto the page. Draw a line from the arrow beside a step.</p>
        <ul>
          {problems.map(({ text, on }) => (
            <li key={`${on ?? ''} ${text}`}>
              <button type="button" disabled={on === undefined} onClick={() => choose(on)}>
                {text}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  const own = problems.filter(({ on }) => on === chosen.id);
  const pick = (name: string, label: string, options: StepData) => (
    <label className="field">
      {label}
      <select
        value={chosen.data[name] ?? ''}
        onChange={(event) => change({ data: { [name]: event.currentTarget.value } })}
      >
        <option value="">Choose</option>
        {Object.entries(options).map(([value, title]) => (
          <option key={value} value={value}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {!('kind' in chosen) && (
        <label className="field">
          When this way is taken
          <select
            value={chosen.text}
            onChange={(event) => change({ text: event.currentTarget.value })}
          >
            <option value="">Always</option>
            <option>Yes</option>
            <option>No</option>
          </select>
        </label>
      )}
      {'kind' in chosen && chosen.kind === 'approval' && pick('approver', 'Who approves', PEOPLE)}
      {'kind' in chosen && chosen.kind === 'condition' && (
        <>
          {pick(
            'field',
            'Which number',
            Object.fromEntries(numbersIn(form).map(({ id, text }) => [id, text])),
          )}
          <label className="field">
            Yes for more than
            <input
              type="number"
              value={chosen.data['over'] ?? ''}
              onChange={(event) => change({ data: { over: event.currentTarget.value } })}
            />
          </label>
        </>
      )}
      {own.map(({ text }) => (
        <p key={text}>{text}</p>
      ))}
      <button type="button" onClick={canvas.remove}>
        Delete
      </button>
    </>
  );
}

type Props = { form: Diagram; diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FlowBuilder({ form, diagram, onChange }: Props) {
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesFor(form), [form]);
  return (
    <div className="builder">
      <div className="list">
        {STEPS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
        <button type="button" disabled={!canvas.canUndo} onClick={canvas.undo}>
          Undo
        </button>
      </div>
      <DiagramCanvas
        label="The way of a request"
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={({ kind, text, data }) => {
          const says = saysOf(form, kind, data);
          return says === undefined ? null : (
            <div className="card">
              <strong>{text}</strong>
              <span>{says}</span>
            </div>
          );
        }}
      />
      <div className="settings">
        <Settings key={canvas.chosen?.id} canvas={canvas} form={form} />
      </div>
    </div>
  );
}
