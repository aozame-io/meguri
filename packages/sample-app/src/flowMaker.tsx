/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where it is drawn what a button of a board leads to. */
import { Button, FormField, Heading, Muted, Notice, Select, TextField } from '@najimu/ui/preact';
import {
  DiagramCanvas,
  useCanvas,
  workflowOf,
  type Canvas,
  type Diagram,
  type WorkflowStep,
} from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Problems, Taking } from './bar';
import { neededIn, numbersIn, rulesOfFlow, saysOf, STEPS, type Asked } from './flow';
import { Maker } from './maker';
import type { PartProps } from './part';
import type { Organization } from './store';
import { askedOf, type Table } from './tables';
import { Who } from './who';
import { CANVAS_WORDS, CHOOSE, NO, say, YES } from './words';

type Known = {
  /** The fields of the boards that begin it. */
  asked: readonly Asked[];
  tables: readonly Table[];
  /** Makes a table for those fields, and returns its id. */
  onTable: () => string;
  go: PartProps['go'];
  /** Its names are offered for who approves. Others can be written too. */
  organization: Organization;
};
/** What each step is for. */
const LOOKS: Readonly<Record<string, string>> = {
  request: say(
    'The flow begins here, when a button of a board is pressed.',
    'ボードのボタンが押されると、ここから始まります。',
  ),
  approval: say(
    'It waits until somebody approves it or sends it back: a person, all with a title, or a unit.',
    '承認か差し戻しがあるまで待ちます。承認する人には、人、役職、部署を選べます。',
  ),
  condition: say(
    'Goes one way or the other by a number, such as an amount over 100.',
    '「金額が 1 万より多い」のように、数で進む先を分けます。',
  ),
  save: say(
    'Keeps what was filled in as a new row of a table.',
    '入力した内容を、DB のテーブルに 1 件のデータとして保存します。',
  ),
  end: say('The flow is done.', 'フローはここで終わります。'),
};
/** Where it is kept, and what comes there. */
function Saving({
  canvas,
  asked,
  tables,
  onTable,
  go,
}: Omit<Known, 'organization'> & { canvas: Canvas }) {
  const { chosen, change } = canvas;
  const table = tables.find(({ id }) => id === chosen?.data['table']);
  const filled =
    table === undefined
      ? []
      : askedOf(table).filter(({ title }) => asked.some((field) => field.title === title));
  return (
    <>
      <FormField label={say('Table to save in', '保存先のテーブル')}>
        {(control) => (
          <Select
            {...control}
            value={table?.id ?? ''}
            onChange={(event) => change({ data: { table: event.currentTarget.value } })}
          >
            <option value="">{CHOOSE}</option>
            {tables.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Select>
        )}
      </FormField>
      <Muted>
        {say(
          'Each column gets what stands in the field of the same name on the board.',
          'ボードの項目が、同じ名前の項目に入ります。',
        )}
        {table !== undefined &&
          asked.length > 0 &&
          say(
            ` Now: ${filled.map(({ title }) => title).join(', ') || 'none'}`,
            `いま入るもの：${filled.map(({ title }) => title).join('、') || 'なし'}`,
          )}
      </Muted>
      {table === undefined ? (
        <Button onClick={() => change({ data: { table: onTable() } })}>
          {asked.length > 0
            ? say('Make a table for the board', 'ボードの項目でテーブルを作る')
            : say('Make a table', 'テーブルを作る')}
        </Button>
      ) : (
        <Button onClick={() => go({ part: 'database', id: table.id, view: 'edit' })}>
          {say('Open the table', 'このテーブルを開く')}
        </Button>
      )}
    </>
  );
}
function Settings({
  canvas,
  numbers,
  organization,
  ...known
}: Known & { canvas: Canvas; numbers: readonly string[] }) {
  const { chosen, change, problems } = canvas;
  if (chosen === undefined)
    return (
      <>
        <Problems canvas={canvas} />
        <Muted>
          {say(
            'Drag a step onto a line, and it goes in between. Draw a line from the arrow beside a chosen step. With a finger, hold a step first to drag it.',
            '手順を線の上までドラッグすると、間に入ります。線は、選んだ手順の横の矢印から引きます。指では、手順を長押ししてからドラッグします。',
          )}
        </Muted>
      </>
    );
  const kind = 'kind' in chosen ? chosen.kind : 'line';
  const title = STEPS.find(({ name }) => name === kind)?.title ?? say('Line', '線');
  return (
    <>
      <div className="head">
        <Heading level={2}>{title}</Heading>
        <Taking onTake={canvas.remove} />
      </div>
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
        <Who
          key={chosen.id}
          label={say('Who approves', '承認する人')}
          organization={organization}
          value={chosen.data['approver'] ?? ''}
          onChange={(approver) => change({ data: { approver } })}
          isOpen
        />
      )}
      {kind === 'condition' && (
        <>
          <FormField label={say('Which number', 'どの数を見るか')}>
            {(control) =>
              numbers.length === 0 ? (
                <TextField
                  {...control}
                  placeholder={say('Name of the field', '項目の名前')}
                  value={chosen.data['field'] ?? ''}
                  onInput={(event) => change({ data: { field: event.currentTarget.value } })}
                />
              ) : (
                <Select
                  {...control}
                  value={chosen.data['field'] ?? ''}
                  onChange={(event) => change({ data: { field: event.currentTarget.value } })}
                >
                  <option value="">{CHOOSE}</option>
                  {numbers.map((one) => (
                    <option key={one} value={one}>
                      {one}
                    </option>
                  ))}
                </Select>
              )
            }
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
      {kind === 'save' && <Saving canvas={canvas} {...known} />}
      {problems
        .filter(({ on }) => on === chosen.id)
        .map(({ text }) => (
          <Notice key={text} tone="warning">
            {text}
          </Notice>
        ))}
    </>
  );
}

/** What the app draws on a step. The others stay as they are. */
function onStep(tables: readonly Table[], { kind, text, data }: WorkflowStep) {
  const says = saysOf(kind, data, tables);
  return says === undefined ? null : (
    <div className="step">
      <strong>{text}</strong>
      <span>{says}</span>
    </div>
  );
}

type Props = Known & {
  /** What it is called. */
  name: string;
  diagram: Diagram;
  /** Without a drawing, the flow is the short one of the beginning again. */
  onChange: (diagram?: Diagram) => void;
};
export function FlowMaker({ name, diagram, onChange, ...known }: Props) {
  const canvas = useCanvas();
  const { asked, tables } = known;
  const workflow = useMemo(() => rulesOfFlow(asked, tables), [asked, tables]);
  // Without a board, those of the tables that it saves in
  const home = asked.length > 0 ? asked : neededIn(workflowOf(diagram), tables);
  const numbers = numbersIn(home.filter((one) => !('id' in one) || one.id !== canvas.chosen?.id));
  return (
    <Maker
      canvas={canvas}
      kinds={STEPS}
      lookOf={(kind) => LOOKS[kind]}
      reset={say('Begin anew', '最初から作り直す')}
      onReset={() => onChange()}
      settings={<Settings key={canvas.chosen?.id} canvas={canvas} numbers={numbers} {...known} />}
    >
      <DiagramCanvas
        label={name}
        words={CANVAS_WORDS}
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={(step) => onStep(tables, step)}
      />
    </Maker>
  );
}
