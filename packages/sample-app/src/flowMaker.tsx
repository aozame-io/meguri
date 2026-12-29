/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where it is drawn what a button of a board leads to. */
import { FormField, Heading, Muted, Notice, Select, TextField } from '@najimu/ui/preact';
import {
  DiagramCanvas,
  useCanvas,
  workflowOf,
  type Canvas,
  type Diagram,
  type WorkflowStep,
} from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Asking } from './asking';
import { Problems, Taking } from './bar';
import { knownIn, neededIn, saysOf, STEPS, type Asked } from './flow';
import { rulesOfFlow } from './flowRules';
import { Maker } from './maker';
import type { PartProps } from './part';
import type { Organization } from './store';
import type { Library, Table } from './tables';
import { WAIT, waitOf } from './waits';
import { CANVAS_WORDS, NO, say, YES } from './words';
import { Writing } from './writing';

type Known = {
  /** The fields of the boards that begin it. */
  asked: readonly Asked[];
  tables: readonly Table[];
  /** Makes a table for those fields, and returns its id. */
  onTable: () => string;
  go: PartProps['go'];
  library: Library;
  /** Its names are offered for what is written. */
  organization: Organization;
};
/** What each step is for. */
const LOOKS: Readonly<Record<string, string>> = {
  request: say(
    'The flow begins here, when a button of a board is pressed.',
    'ボードのボタンが押されると、ここから始まります。',
  ),
  condition: say(
    'Goes one way or the other, such as by an amount over 100, or by the state.',
    '「金額が 1 万より多い」「状態が承認待ち」のように、進む先を分けます。',
  ),
  save: say(
    'Keeps what was filled in as a new row of a table. What comes into each column can be chosen.',
    '入力した内容を、新しい 1 件のデータとして保存します。どの項目に何を入れるかも選べます。',
  ),
  update: say(
    'Changes the row that is open on the board: its state, for example, or who has it now.',
    'ボードで開いているデータを書き換えます。「状態」や「担当」を変えるときに使います。',
  ),
  wait: say(
    'Writes in the row, and stops until a button is pressed: approve or send back, for example. The line from here says which button it is.',
    'データに「承認待ち」などと書いて、ボタンが押されるまで止まります。「承認する」「差し戻す」のように、ここから出る線の名前がボタンになります。',
  ),
  end: say('The flow is done.', 'フローはここで終わります。'),
};
type SettingsProps = Omit<Known, 'asked' | 'tables'> & {
  canvas: Canvas;
  known: readonly Asked[];
  /** The kind of a step. */
  kindOf: (id: string | undefined) => string | undefined;
};
function Settings({ canvas, known, kindOf, ...others }: SettingsProps) {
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
  const origin = 'to' in chosen ? kindOf(chosen.from) : undefined;
  const title = STEPS.find(({ name }) => name === kind)?.title ?? say('Line', '線');
  return (
    <>
      <div className="head">
        <Heading level={2}>{title}</Heading>
        <Taking onTake={canvas.remove} />
      </div>
      {origin !== undefined && origin !== 'condition' && (
        <FormField
          label={
            origin === WAIT || origin === 'request'
              ? say('The button that leads here', 'どのボタンで進むか')
              : say('Name', '名前')
          }
        >
          {(control) => (
            <TextField
              {...control}
              value={chosen.text}
              onInput={(event) => change({ text: event.currentTarget.value })}
            />
          )}
        </FormField>
      )}
      {origin === 'condition' && (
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
      {kind === 'condition' && (
        <Asking known={known} data={chosen.data} change={(data) => change({ data })} />
      )}
      {(kind === 'save' || kind === 'update' || kind === WAIT) && (
        <Writing
          {...others}
          known={known}
          kind={kind}
          data={chosen.data}
          change={(data) => change({ data })}
        />
      )}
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
function onStep(tables: readonly Table[], { kind, text, data }: WorkflowStep, waiting: number) {
  const says = saysOf(kind, data, tables);
  return says === undefined ? null : (
    <div className="step">
      <strong>
        {text}
        {waiting > 0 && say(` (${waiting} now)`, `（${waiting} 件）`)}
      </strong>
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
  const { asked, tables, ...others } = known;
  const workflow = useMemo(() => rulesOfFlow(asked, tables), [asked, tables]);
  // Without a board, those of the tables that it saves in
  const way = useMemo(() => workflowOf(diagram), [diagram]);
  const { library } = known;
  /** How many rows wait at each step. */
  const waiting = useMemo(() => {
    const homes = tables.filter(({ id }) =>
      way.steps.some(({ kind, data }) => kind === WAIT && data['table'] === id),
    );
    const at = homes.flatMap((table) =>
      library.rowsOf(table.id).map((row) => waitOf(way, { table, row })?.id),
    );
    return new Map([...Map.groupBy(at, (id) => id)].map(([id, all]) => [id, all.length]));
  }, [way, tables, library]);
  const home = asked.length > 0 ? asked : neededIn(way, tables);
  const all = knownIn(
    way,
    home.filter((one) => !('id' in one) || one.id !== canvas.chosen?.id),
    tables,
  );
  return (
    <Maker
      canvas={canvas}
      kinds={STEPS}
      lookOf={(kind) => LOOKS[kind]}
      reset={say('Begin anew', '最初から作り直す')}
      onReset={() => onChange()}
      settings={
        <Settings
          key={canvas.chosen?.id}
          canvas={canvas}
          known={all}
          kindOf={(id) => way.steps.find((step) => step.id === id)?.kind}
          {...others}
        />
      }
    >
      <DiagramCanvas
        label={name}
        words={CANVAS_WORDS}
        canvas={canvas}
        diagram={diagram}
        onChange={onChange}
        workflow={workflow}
        content={(step) => onStep(tables, step, waiting.get(step.id) ?? 0)}
      />
    </Maker>
  );
}
