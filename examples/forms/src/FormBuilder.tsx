import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowRules,
} from 'meguri/react';

import { Field } from './Field';
import { FIELDS } from './fields';

// Nothing in a form is joined by lines
const workflow: WorkflowRules = { steps: FIELDS, joins: () => false };

function Settings({ canvas: { chosen, change, remove } }: { canvas: Canvas }) {
  if (chosen === undefined || !('kind' in chosen))
    return <p>Drag a field onto the form. Press one to change it.</p>;
  const { text, data, kind, span = 1 } = chosen;
  return (
    <>
      <label className="field">
        Question
        <input value={text} onChange={(event) => change({ text: event.currentTarget.value })} />
      </label>
      {kind === 'choice' && (
        <label className="field">
          Choices, one on each line
          <textarea
            value={data['options'] ?? ''}
            onChange={(event) => change({ data: { options: event.currentTarget.value } })}
          />
        </label>
      )}
      <label>
        <input
          type="checkbox"
          checked={data['required'] === 'yes'}
          onChange={(event) =>
            change({ data: { required: event.currentTarget.checked ? 'yes' : undefined } })
          }
        />{' '}
        Has to be filled in
      </label>
      <label>
        <input
          type="checkbox"
          checked={span === 2}
          onChange={(event) => change({ span: event.currentTarget.checked ? 2 : 1 })}
        />{' '}
        As wide as the form
      </label>
      <button type="button" onClick={remove}>
        Delete
      </button>
    </>
  );
}

type Props = { diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FormBuilder({ diagram, onChange }: Props) {
  const canvas = useCanvas();
  return (
    <div className="builder">
      <div className="list">
        {FIELDS.map(({ name, title }) => (
          <StepButton key={name} canvas={canvas} kind={name}>
            {title}
          </StepButton>
        ))}
        <button type="button" disabled={!canvas.canUndo} onClick={canvas.undo}>
          Undo
        </button>
      </div>
      <DiagramCanvas
        label="The form"
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={(field) => <Field field={field} />}
      />
      <div className="settings">
        <Settings key={canvas.chosen?.id} canvas={canvas} />
      </div>
    </div>
  );
}
