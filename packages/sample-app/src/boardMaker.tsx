/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where a board is put together: its parts are dragged to their places. */
import { Button, Choice, FormField, Select, TextField } from '@najimu/ui/preact';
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
import { Field } from './field';
import { boardFor, BUTTON, fieldOf, isShown, PARTS, rulesOfBoard } from './form';
import { OneOf } from './oneOf';
import { GROUPS } from './organization';
import type { PartProps } from './part';
import { Shown } from './shown';
import { ShownSettings, type ShownSettingsProps } from './shownSettings';
import type { Library, Table } from './tables';
import type { Flow } from './useKept';
import { CANVAS_WORDS, CHOOSE, DELETE, say } from './words';

type Known = Pick<PartProps, 'tables' | 'onEdit'> & {
  flows: Readonly<Record<string, Flow>>;
  /** Makes a flow, with a table for the fields of the board where it is to save them. Returns its id. */
  onFlow: (isSaving: boolean) => string;
  onTable: (title: string) => string;
  boards: ShownSettingsProps['boards'];
  onBoard: ShownSettingsProps['onBoard'];
};
type SettingsProps = Known & { canvas: Canvas; library: Library };
function Settings({
  canvas,
  tables,
  library,
  flows,
  onFlow,
  onTable,
  onEdit,
  ...rest
}: SettingsProps) {
  const { chosen, change, remove, columns = 1, problems } = canvas;
  if (chosen === undefined || !('kind' in chosen)) return <Problems canvas={canvas} />;
  const { text, data, span = 1 } = chosen;
  const field = fieldOf(chosen);
  const { flow = '' } = data;
  const isRequired = field?.isRequired === true;
  return (
    <>
      <FormField
        label={chosen.kind === BUTTON ? say('What is on it', 'ボタンの文字') : say('Name', '名前')}
      >
        {(control) => (
          <TextField
            {...control}
            value={text}
            onInput={(event) => change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {isShown(chosen) && (
        <ShownSettings
          kind={chosen.kind}
          data={data}
          tables={tables}
          library={library}
          {...rest}
          onEdit={onEdit}
          onChange={(next) => change({ data: next })}
        />
      )}
      {chosen.kind === BUTTON && (
        <>
          <OneOf
            label={say('Flow that a press begins', '押したときに流すフロー')}
            value={flow}
            options={[
              ['', CHOOSE],
              ...Object.entries(flows).map(([id, { name }]) => [id, name] as const),
            ]}
            onChoose={(id) => change({ data: { flow: id } })}
          />
          {Object.hasOwn(flows, flow) ? (
            <Button onClick={() => onEdit('flow', flow)}>
              {say('Open the flow', 'このフローを開く')}
            </Button>
          ) : (
            <>
              <Button onClick={() => change({ data: { flow: onFlow(true) } })}>
                {say('Make a flow that saves in the DB', 'DB に保存するフローを作る')}
              </Button>
              <Button onClick={() => change({ data: { flow: onFlow(false) } })}>
                {say('Make a flow', 'フローだけを作る')}
              </Button>
            </>
          )}
        </>
      )}
      {field !== undefined && field.asks !== 'yesNo' && (
        <Choice
          type="checkbox"
          checked={isRequired}
          onChange={() => change({ data: { required: isRequired ? undefined : 'true' } })}
        >
          {say('Required', '必須')}
        </Choice>
      )}
      {field?.group !== undefined && (
        <OneOf
          label={say('What is chosen', '何を選ぶか')}
          value={field.group}
          options={GROUPS}
          onChoose={(group) => change({ data: { group } })}
        />
      )}
      {field?.refers !== undefined && (
        <>
          <OneOf
            label={say('Table with the choices', 'どのテーブルから選ぶか')}
            value={field.refers.table}
            options={[['', CHOOSE], ...tables.map(({ id, title }) => [id, title] as const)]}
            onChoose={(table) => change({ data: { table } })}
          />
          {!tables.some(({ id }) => id === field.refers?.table) && (
            <Button onClick={() => change({ data: { table: onTable(text) } })}>
              {say('Make a table', 'テーブルを作る')}
            </Button>
          )}
        </>
      )}
      {columns > 1 && (
        <OneOf
          label={say('Width', '横幅')}
          value={String(Math.min(span, columns))}
          options={Array.from({ length: columns }, (_, i) => String(i + 1)).map((count) => [
            count,
            say(`${count} of ${columns} columns`, `${columns} 列のうち ${count} 列分`),
          ])}
          onChoose={(count) => change({ span: Number(count) })}
        />
      )}
      {problems
        .filter(({ on }) => on === chosen.id)
        .map((problem) => (
          <p key={problem.text}>{problem.text}</p>
        ))}
      <Button onClick={remove}>{DELETE}</Button>
    </>
  );
}

/** A part as it will be. */
function onBoard(tables: readonly Table[], library: Library, step: WorkflowStep) {
  if (isShown(step))
    return (
      <div className="asked">
        <Shown part={step} tables={tables} library={library} />
      </div>
    );
  const field = fieldOf(step);
  if (field !== undefined)
    return (
      <div className="asked">
        <Field
          field={field}
          title={step.text}
          value={field.first}
          choices={library.choicesOf(field)}
        />
      </div>
    );
  return step.kind === BUTTON ? (
    <div className="asked">
      <Button tone="primary">{step.text}</Button>
    </div>
  ) : null;
}

type Props = Known & {
  diagram: Diagram;
  library: Library;
  onChange: (diagram: Diagram) => void;
};
export function BoardMaker({ diagram, library, onChange, ...known }: Props) {
  const { tables, flows } = known;
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesOfBoard(tables, flows), [tables, flows]);
  return (
    <>
      <Bar
        canvas={canvas}
        reset={say('Clear the board', '全部消す')}
        onReset={() => onChange(boardFor())}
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
          'Press a part, and it comes to the board. Drag it to its place, or press it to change it. With a finger, hold it first to drag it.',
          'パーツを押すと、ボードに入ります。ドラッグで並べ替え、押すと設定を変えられます。指では、長押ししてからドラッグします。',
        )}
      </p>
      <div className="maker">
        <div className="list">
          {PARTS.map(({ name, title }) => (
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
          content={(step) => onBoard(tables, library, step)}
        />
        <div className="settings">
          <Settings key={canvas.chosen?.id} canvas={canvas} library={library} {...known} />
        </div>
      </div>
    </>
  );
}
