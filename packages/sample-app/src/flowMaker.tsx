/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where it is drawn who approves what is filled in. */
import { Button, FormField, Select, TextField } from '@najimu/ui/preact';
import {
  DiagramCanvas,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowStep,
} from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Bar, Problems } from './bar';
import { rulesOfFlow, saysOf, STEPS } from './flow';
import type { Field } from './tables';
import { CANVAS_WORDS, CHOOSE, DELETE, NO, say, YES } from './words';

function Settings({ canvas, numbers }: { canvas: Canvas; numbers: readonly Field[] }) {
  const { chosen, change, problems } = canvas;
  if (chosen === undefined)
    return (
      <>
        <p>
          {say(
            'Drag a step onto the page. Draw a line from the arrow beside a chosen step. With a finger, hold a step first to drag it.',
            '左の手順を図へドラッグします。線は、選んだ手順の横の矢印から引きます。指では、手順を長押ししてからドラッグします。',
          )}
        </p>
        <Problems canvas={canvas} />
      </>
    );
  const kind = 'kind' in chosen ? chosen.kind : 'line';
  return (
    <>
      {kind === 'line' && (
        <FormField label={say('When this way is taken', 'この線へ進むとき')}>
          {(control) => (
            <Select
              {...control}
              value={chosen.text}
              onChange={(event) => change({ text: event.currentTarget.value })}
            >
              <option value="">{say('Always', 'いつも')}</option>
              <option value={YES}>{YES}</option>
              <option value={NO}>{NO}</option>
            </Select>
          )}
        </FormField>
      )}
      {kind === 'approval' && (
        <FormField label={say('Who approves', '承認する人')}>
          {(control) => (
            <TextField
              {...control}
              value={chosen.data['approver'] ?? ''}
              onInput={(event) => change({ data: { approver: event.currentTarget.value } })}
            />
          )}
        </FormField>
      )}
      {kind === 'condition' && (
        <>
          <FormField label={say('Which number', 'どの数を見るか')}>
            {(control) => (
              <Select
                {...control}
                value={chosen.data['field'] ?? ''}
                onChange={(event) => change({ data: { field: event.currentTarget.value } })}
              >
                <option value="">{CHOOSE}</option>
                {numbers.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField label={say('Yes for more than', 'これより多ければ「はい」')}>
            {(control) => (
              <TextField
                {...control}
                type="number"
                value={chosen.data['over'] ?? ''}
                onInput={(event) => change({ data: { over: event.currentTarget.value } })}
              />
            )}
          </FormField>
        </>
      )}
      {problems
        .filter(({ on }) => on === chosen.id)
        .map(({ text }) => (
          <p key={text}>{text}</p>
        ))}
      <Button onClick={canvas.remove}>{DELETE}</Button>
    </>
  );
}

/** What the app draws on a step. The others stay as they are. */
function onStep(numbers: readonly Field[], { kind, text, data }: WorkflowStep) {
  const says = saysOf(numbers, kind, data);
  return says === undefined ? null : (
    <div className="step">
      <strong>{text}</strong>
      <span>{says}</span>
    </div>
  );
}

type Props = {
  /** What it is called. */
  name: string;
  /** What a condition can ask about. */
  numbers: readonly Field[];
  diagram: Diagram;
  /** Without a drawing, the flow is the short one of the beginning again. */
  onChange: (diagram?: Diagram) => void;
};
export function FlowMaker({ name, numbers, diagram, onChange }: Props) {
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesOfFlow(numbers), [numbers]);
  return (
    <>
      <Bar
        canvas={canvas}
        reset={say('Begin without approvals', '承認なしから作り直す')}
        onReset={() => onChange()}
      />
      <div className="maker">
        <div className="list">
          {STEPS.map(({ name: kind, title }) => (
            <StepButton key={kind} canvas={canvas} kind={kind} className="new">
              {title}
            </StepButton>
          ))}
        </div>
        <DiagramCanvas
          label={name}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={(step) => onStep(numbers, step)}
        />
        <div className="settings">
          <Settings key={canvas.chosen?.id} canvas={canvas} numbers={numbers} />
        </div>
      </div>
    </>
  );
}
