/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where a board is put together: its parts are dragged to their places. */
import {
  Button,
  Choice,
  Disclosure,
  FormField,
  Heading,
  Muted,
  Notice,
  TextField,
} from '@najimu/ui/preact';
import {
  DiagramCanvas,
  formOf,
  useCanvas,
  type Canvas,
  type Diagram,
  type WorkflowStep,
} from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { Bar, Problems, Taking } from './bar';
import { Field } from './field';
import {
  boardFor,
  BUTTON,
  fieldOf,
  isFromTable,
  isShown,
  PARTS,
  ORG_CHART,
  PEOPLE,
  rulesOfBoard,
} from './form';
import { OneOf } from './oneOf';
import { GROUPS } from './organization';
import { Palette } from './palette';
import type { PartProps } from './part';
import { Shown } from './shown';
import { ShownMore } from './shownMore';
import { ShownSettings, type ShownSettingsProps } from './shownSettings';
import type { Library } from './tables';
import { isFor } from './user';
import { Who } from './who';
import { CANVAS_WORDS, CHOOSE, say } from './words';

type Known = Pick<PartProps, 'tables' | 'go' | 'user' | 'kept'> & {
  /** Makes a flow, with a table for the fields of the board where it is to save them. Returns its id. */
  onFlow: (isSaving: boolean) => string;
  onTable: (title: string) => string;
  onBoard: ShownSettingsProps['onBoard'];
};
/** These show the organization, and there is nothing to set. */
const STILL = new Set([ORG_CHART, PEOPLE]);
/** What is set there and changes what is seen. */
const DETAILS = ['for', 'where', 'sort', 'hides', 'opens'];
type SettingsProps = Known & { canvas: Canvas; library: Library };
function Settings({ canvas, tables, library, kept, onFlow, onTable, go, ...rest }: SettingsProps) {
  const { boards, flows, organization } = kept;
  const { chosen, change, remove, columns = 1, problems } = canvas;
  if (chosen === undefined || !('kind' in chosen))
    return (
      <>
        <OneOf
          label={say('Columns', '列の数')}
          value={String(columns)}
          options={['1', '2', '3', '4'].map((count) => [count, count])}
          onChoose={(count) => canvas.changeColumns(Number(count))}
        />
        <Problems canvas={canvas} />
        <Muted>
          {say(
            'Press a part, and it comes to the board. Drag it to its place, or press it to change it. With a finger, hold it first to drag it. There can be several buttons, each with a flow of its own.',
            'パーツを押すと、ボードに入ります。ドラッグで並べ替え、押すと設定を変えられます。指では、長押ししてからドラッグします。ボタンはいくつでも置けて、それぞれに別のフローを選べます。',
          )}
        </Muted>
      </>
    );
  const { text, data, span = 1 } = chosen;
  const field = fieldOf(chosen);
  const { flow = '' } = data;
  const isRequired = field?.isRequired === true;
  const shown = {
    ...rest,
    kind: chosen.kind,
    data,
    tables: library.sources,
    library,
    boards,
    flows,
    go,
    onChange: (next: Readonly<Record<string, string | undefined>>) => change({ data: next }),
  };
  return (
    <>
      <div className="head">
        <Heading level={2}>{PARTS.find(({ name }) => name === chosen.kind)?.title}</Heading>
        <Taking onTake={remove} />
      </div>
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
      {isShown(chosen) && !STILL.has(chosen.kind) && <ShownSettings {...shown} />}
      {chosen.kind === BUTTON && (
        <>
          <OneOf
            label={say('Flow that a press begins', '押したときに始めるフロー')}
            value={flow}
            options={[
              ['', CHOOSE],
              ...Object.entries(flows).map(([id, { name }]) => [id, name] as const),
            ]}
            onChoose={(id) => change({ data: { flow: id } })}
          />
          {Object.hasOwn(flows, flow) ? (
            <Button onClick={() => go({ part: 'flow', id: flow, view: 'edit' })}>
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
      {/* What can be left as it is does not stand in the way. What was set is seen */}
      <Disclosure
        title={say('More settings', '詳しい設定')}
        open={DETAILS.some((key) => (data[key] ?? '') !== '')}
      >
        {isFromTable(chosen) && <ShownMore {...shown} />}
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
        {organization.members.length > 0 && (
          <Who
            key={chosen.id}
            label={say('Who sees it', '見せる相手')}
            organization={organization}
            value={data['for'] ?? ''}
            onChange={(name) => change({ data: { for: name } })}
            none={say('Everybody', '全員')}
          />
        )}
      </Disclosure>
      {problems
        .filter(({ on }) => on === chosen.id)
        .map((problem) => (
          <Notice key={problem.text} tone="warning">
            {problem.text}
          </Notice>
        ))}
    </>
  );
}

/** A part as it will be. Pale, if who uses the app will not see it. */
function onBoard(
  { library, kept, user }: Pick<PartProps, 'library' | 'kept' | 'user'>,
  step: WorkflowStep,
  isFirst: boolean,
) {
  const field = fieldOf(step);
  if (field === undefined && !isShown(step) && step.kind !== BUTTON) return null;
  const isSeen = isFor(kept.organization, user, step.data['for']);
  return (
    <div className={isSeen ? 'asked' : 'asked unseen'}>
      {isShown(step) && <Shown part={step} library={library} kept={kept} user={user} />}
      {field !== undefined && (
        <Field
          field={field}
          title={step.text}
          value={field.first}
          choices={library.choicesOf(field)}
        />
      )}
      {step.kind === BUTTON && (
        <div className="bound">
          <Button {...(isFirst && { tone: 'primary' })}>{step.text}</Button>
          {/* Which flow each of them begins is seen without opening its settings */}
          <Muted>
            {`→ ${kept.flows[step.data['flow'] ?? '']?.name ?? say('no flow yet', 'フローは未設定')}`}
          </Muted>
        </div>
      )}
    </div>
  );
}

type Props = Known & {
  diagram: Diagram;
  library: Library;
  onChange: (diagram: Diagram) => void;
};
export function BoardMaker({ diagram, library, onChange, ...known }: Props) {
  const { user, kept } = known;
  const { flows } = kept;
  const canvas = useCanvas();
  const workflow = useMemo(() => rulesOfBoard(library.sources, flows), [library, flows]);
  // The one that stands out, as on the board itself
  const first = formOf(diagram).fields.find(({ kind }) => kind === BUTTON)?.id;
  return (
    <div className="maker">
      <Palette canvas={canvas} kinds={PARTS} />
      <div className="stage">
        <Bar
          canvas={canvas}
          reset={say('Clear the board', '全部消す')}
          onReset={() => onChange(boardFor())}
        />
        <DiagramCanvas
          label={say('The board', 'ボード')}
          words={CANVAS_WORDS}
          canvas={canvas}
          diagram={diagram}
          onChange={onChange}
          workflow={workflow}
          content={(step) => onBoard({ library, kept, user }, step, step.id === first)}
        />
      </div>
      <div className="settings">
        <Settings key={canvas.chosen?.id} canvas={canvas} library={library} {...known} />
      </div>
    </div>
  );
}
