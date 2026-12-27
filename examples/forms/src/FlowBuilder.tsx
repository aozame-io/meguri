import { Button, FormField, Select, TextField } from '@najimu/ui/react';
import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type StepData,
} from 'meguri/react';
import { useMemo } from 'react';

import { Bar } from './Bar';
import { NO, numbersIn, PEOPLE, rulesFor, saysOf, STEPS, YES } from './flow';
import { CANVAS_WORDS, CHOOSE, DELETE, say } from './words';

type SettingsProps = { canvas: Canvas; form: Diagram };
function Settings({ canvas, form }: SettingsProps) {
  const { chosen, change, problems, choose } = canvas;
  if (chosen === undefined)
    return (
      <>
        <p>
          {say(
            'Drag a step onto the page. Draw a line from the arrow beside a chosen step. With a finger, hold a step first to drag it.',
            '左の手順を図へドラッグします。線は、選んだ手順の横の矢印から引きます。指では、手順を長押ししてからドラッグします。',
          )}
        </p>
        <ul>
          {problems.map(({ text, on }) => (
            <li key={`${on ?? ''} ${text}`}>
              {on === undefined ? text : <Button onClick={() => choose(on)}>{text}</Button>}
            </li>
          ))}
        </ul>
      </>
    );
  const own = problems.filter(({ on }) => on === chosen.id);
  const pick = (name: string, label: string, options: StepData) => (
    <FormField label={label}>
      {(control) => (
        <Select
          {...control}
          value={chosen.data[name] ?? ''}
          onChange={(event) => change({ data: { [name]: event.currentTarget.value } })}
        >
          <option value="">{CHOOSE}</option>
          {Object.entries(options).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </Select>
      )}
    </FormField>
  );
  return (
    <>
      {!('kind' in chosen) && (
        <FormField label={say('When this way is taken', 'この線へ進むとき')}>
          {(control) => (
            <Select
              {...control}
              value={chosen.text}
              onChange={(event) => change({ text: event.currentTarget.value })}
            >
              <option value="">{say('Always', 'いつも')}</option>
              <option>{YES}</option>
              <option>{NO}</option>
            </Select>
          )}
        </FormField>
      )}
      {'kind' in chosen &&
        chosen.kind === 'approval' &&
        pick('approver', say('Who approves', '承認する人'), PEOPLE)}
      {'kind' in chosen && chosen.kind === 'condition' && (
        <>
          {pick(
            'field',
            say('Which number', 'どの数を見るか'),
            Object.fromEntries(numbersIn(form).map(({ id, text }) => [id, text])),
          )}
          <FormField label={say('Yes for more than', 'これより多ければ「はい」')}>
            {(control) => (
              <TextField
                {...control}
                type="number"
                value={chosen.data['over'] ?? ''}
                onChange={(event) => change({ data: { over: event.currentTarget.value } })}
              />
            )}
          </FormField>
        </>
      )}
      {own.map(({ text }) => (
        <p key={text}>{text}</p>
      ))}
      <Button onClick={canvas.remove}>{DELETE}</Button>
    </>
  );
}

type Props = { form: Diagram; diagram: Diagram; onChange: (diagram: Diagram) => void };
export function FlowBuilder({ form, diagram, onChange }: Props) {
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesFor(form), [form]);
  return (
    <>
      <Bar canvas={canvas} />
      <div className="builder">
        <div className="list">
          {STEPS.map(({ name, title }) => (
            <StepButton key={name} canvas={canvas} kind={name} className="new">
              {title}
            </StepButton>
          ))}
        </div>
        <DiagramCanvas
          label={say('The way of a request', '申請の流れ')}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={({ kind, text, data }) => {
            const says = saysOf(form, kind, data);
            return says === undefined ? null : (
              <div className="step">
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
    </>
  );
}
