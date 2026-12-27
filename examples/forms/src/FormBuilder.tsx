import { Button, Choice, FormField, Select, TextArea, TextField } from '@najimu/ui/react';
import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowRules,
} from 'meguri/react';

import { Bar } from './Bar';
import { Field } from './Field';
import { FIELDS } from './fields';
import { CANVAS_WORDS, DELETE, say } from './words';

// Nothing in a form is joined by lines
const workflow: WorkflowRules = { steps: FIELDS, joins: () => false };

function Settings({ canvas }: { canvas: Canvas }) {
  const { chosen, change, remove, columns = 1 } = canvas;
  if (chosen === undefined || !('kind' in chosen))
    return (
      <p>
        {say(
          'Drag a field onto the form, or press one there to change it. With a finger, hold it first.',
          '左の入力欄をフォームへドラッグします。フォームの中の欄を押すと、設定を変えられます。指では、長押ししてからドラッグします。',
        )}
      </p>
    );
  const { text, data, kind, span = 1 } = chosen;
  return (
    <>
      <FormField label={say('Question', '質問')}>
        {(control) => (
          <TextField
            {...control}
            value={text}
            onChange={(event) => change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {kind === 'choice' && (
        <FormField label={say('Choices, one on each line', '選択肢（1 行に 1 つ）')}>
          {(control) => (
            <TextArea
              {...control}
              rows={4}
              value={data['options'] ?? ''}
              onChange={(event) => change({ data: { options: event.currentTarget.value } })}
            />
          )}
        </FormField>
      )}
      <Choice
        type="checkbox"
        checked={data['required'] === 'yes'}
        onChange={(required: boolean) =>
          change({ data: { required: required ? 'yes' : undefined } })
        }
      >
        {say('Has to be filled in', '必須にする')}
      </Choice>
      {columns > 1 && (
        <FormField label={say('Width', '横幅')}>
          {(control) => (
            <Select
              {...control}
              value={Math.min(span, columns)}
              onChange={(event) => change({ span: Number(event.currentTarget.value) })}
            >
              {Array.from({ length: columns }, (_, i) => (
                <option key={i} value={i + 1}>
                  {say(`${i + 1} of ${columns} columns`, `${columns} 列のうち ${i + 1} 列分`)}
                </option>
              ))}
            </Select>
          )}
        </FormField>
      )}
      <Button onClick={remove}>{DELETE}</Button>
    </>
  );
}

type Props = { diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FormBuilder({ diagram, onChange }: Props) {
  const canvas = useCanvas();
  return (
    <>
      <Bar canvas={canvas}>
        <label className="row">
          {say('Columns', '列の数')}
          <Select
            value={canvas.columns ?? 1}
            onChange={(event) => canvas.changeColumns(Number(event.currentTarget.value))}
          >
            {[1, 2, 3, 4].map((count) => (
              <option key={count}>{count}</option>
            ))}
          </Select>
        </label>
      </Bar>
      <div className="builder">
        <div className="list">
          {FIELDS.map(({ name, title }) => (
            <StepButton key={name} canvas={canvas} kind={name} className="new">
              {title}
            </StepButton>
          ))}
        </div>
        <DiagramCanvas
          label={say('The form', 'フォーム')}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={(field) => (
            <div className="asked">
              <Field field={field} />
            </div>
          )}
        />
        <div className="settings">
          <Settings key={canvas.chosen?.id} canvas={canvas} />
        </div>
      </div>
    </>
  );
}
