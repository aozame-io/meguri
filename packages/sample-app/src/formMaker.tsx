/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where the form of a board is put together: the columns of its table are dragged to their places. */
import { Button, FormField, Select, TextField } from '@najimu/ui/preact';
import {
  DiagramCanvas,
  formOf,
  StepButton,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowStep,
} from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Bar, Problems } from './bar';
import { Field } from './field';
import { rulesOfForm } from './form';
import { askedOf, type Library, type Table } from './tables';
import { CANVAS_WORDS, say } from './words';

function Settings({ canvas }: { canvas: Canvas }) {
  const { chosen, change, remove, columns = 1 } = canvas;
  if (chosen === undefined || !('kind' in chosen)) return <Problems canvas={canvas} />;
  const { text, span = 1 } = chosen;
  return (
    <>
      <FormField label={say('Question', '質問')}>
        {(control) => (
          <TextField
            {...control}
            value={text}
            onInput={(event) => change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {columns > 1 && (
        <FormField label={say('Width', '横幅')}>
          {(control) => (
            <Select
              {...control}
              value={String(Math.min(span, columns))}
              onChange={(event) => change({ span: Number(event.currentTarget.value) })}
            >
              {Array.from({ length: columns }, (_, i) => String(i + 1)).map((count) => (
                <option key={count} value={count}>
                  {say(`${count} of ${columns} columns`, `${columns} 列のうち ${count} 列分`)}
                </option>
              ))}
            </Select>
          )}
        </FormField>
      )}
      <Button onClick={remove}>{say('Take off the board', 'ボードから外す')}</Button>
    </>
  );
}

/** A field as it will be filled in. */
function onForm(table: Table, library: Library, { kind, text }: WorkflowStep) {
  const field = askedOf(table).find(({ id }) => id === kind);
  return field === undefined ? null : (
    <div className="asked">
      <Field field={field} title={text} value={field.first} choices={library.choicesOf(field)} />
    </div>
  );
}

type Props = {
  table: Table;
  diagram: Diagram;
  library: Library;
  /** Without a drawing, the form is that of the columns again. */
  onChange: (diagram?: Diagram) => void;
};
export function FormMaker({ table, diagram, library, onChange }: Props) {
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesOfForm(table), [table]);
  const placed = new Set(formOf(diagram).fields.map(({ kind }) => kind));
  const left = workflow.steps.filter(({ name }) => !placed.has(name));
  return (
    <>
      <Bar
        canvas={canvas}
        reset={say('Make it from the table again', 'テーブルの項目から作り直す')}
        onReset={() => onChange()}
      >
        <label className="row">
          {say('Columns', '列の数')}
          <Select
            value={String(canvas.columns ?? 1)}
            onChange={(event) => canvas.changeColumns(Number(event.currentTarget.value))}
          >
            {['1', '2', '3', '4'].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </Select>
        </label>
      </Bar>
      <p>
        {say(
          'Drag a field to its place, or press one to change it. With a finger, hold it first to drag it. What a field asks for, and whether it has to be filled in, comes from the database.',
          '欄をドラッグして並べ替えます。押すと設定を変えられます。指では、長押ししてからドラッグします。欄の種類と、必須かどうかは DB で決まります。',
        )}
      </p>
      <div className="maker">
        <div className="list">
          {left.length === 0 && (
            <p>
              {say(
                'All of the table is on the board.',
                'テーブルの項目は、全部ボードに入っています。',
              )}
            </p>
          )}
          {left.map(({ name, title }) => (
            <StepButton key={name} canvas={canvas} kind={name} className="new">
              {title}
            </StepButton>
          ))}
        </div>
        <DiagramCanvas
          label={say('The board', 'ボード')}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={(step) => onForm(table, library, step)}
        />
        <div className="settings">
          <Settings key={canvas.chosen?.id} canvas={canvas} />
        </div>
      </div>
    </>
  );
}
