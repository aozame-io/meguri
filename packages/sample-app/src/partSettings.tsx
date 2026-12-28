/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What is set for one part of a board. */
import { Button, Choice, Disclosure, FormField, TextField } from '@najimu/ui/preact';
import type { FormField as Part } from 'meguri/preact';

import { BUTTON, COLUMNS, fieldOf, isFromTable, isShown, ORG_CHART, PEOPLE } from './form';
import { OneOf } from './oneOf';
import { GROUPS } from './organization';
import type { PartProps } from './part';
import { ShownMore } from './shownMore';
import { ShownSettings, type ShownSettingsProps } from './shownSettings';
import { Who } from './who';
import { CHOOSE, say } from './words';

export type Made = {
  /** Makes a flow, with a table for the fields of the board where it is to save them. Returns its id. */
  onFlow: (isSaving: boolean) => string;
  onTable: (title: string) => string;
  onBoard: ShownSettingsProps['onBoard'];
};
export type PartChange = {
  readonly text?: string;
  readonly span?: number;
  /** What is not named stays. */
  readonly data?: Readonly<Record<string, string | undefined>>;
};
/** These show the organization, and there is nothing to set. */
const STILL = new Set([ORG_CHART, PEOPLE]);
/** What is set there and changes what is seen. */
const DETAILS = ['for', 'where', 'sort', 'hides', 'opens'];
const WIDTHS = [
  [3, say('A quarter', '4 分の 1')],
  [4, say('A third', '3 分の 1')],
  [6, say('Half', '半分')],
  [8, say('Two thirds', '3 分の 2')],
  [9, say('Three quarters', '4 分の 3')],
  [COLUMNS, say('All of it', '全部')],
] as const;

type Props = Pick<PartProps, 'tables' | 'library' | 'kept' | 'go'> &
  Made & { part: Part; change: (change: PartChange) => void };
export function PartSettings({ part, change, tables, library, kept, go, ...made }: Props) {
  const { boards, flows, organization } = kept;
  const { onFlow, onTable, onBoard } = made;
  const { kind, text, data, span } = part;
  const field = fieldOf(part);
  const { flow = '' } = data;
  const isRequired = field?.isRequired === true;
  const shown = {
    onBoard,
    kind,
    data,
    tables: library.sources,
    library,
    boards,
    flows,
    go,
    onChange: (next: Readonly<Record<string, string | undefined>>) => change({ data: next }),
  };
  const widths = WIDTHS.some(([width]) => width === span)
    ? WIDTHS
    : ([[span, say('As it was dragged', 'ドラッグした幅')], ...WIDTHS] as const);
  return (
    <div className="settings">
      <FormField
        label={kind === BUTTON ? say('What is on it', 'ボタンの文字') : say('Name', '名前')}
      >
        {(control) => (
          <TextField
            {...control}
            value={text}
            onInput={(event) => change({ text: event.currentTarget.value })}
          />
        )}
      </FormField>
      {isShown(part) && !STILL.has(kind) && <ShownSettings {...shown} />}
      {kind === BUTTON && (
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
      <OneOf
        label={say('Width', '横幅')}
        value={String(span)}
        options={widths.map(([width, title]) => [String(width), title] as const)}
        onChoose={(width) => change({ span: Number(width) })}
      />
      {/* What can be left as it is does not stand in the way. What was set is seen */}
      <Disclosure
        title={say('More settings', '詳しい設定')}
        open={DETAILS.some((key) => (data[key] ?? '') !== '')}
      >
        {isFromTable(part) && <ShownMore {...shown} />}
        {organization.members.length > 0 && (
          <Who
            key={part.id}
            label={say('Who sees it', '見せる相手')}
            organization={organization}
            value={data['for'] ?? ''}
            onChange={(name) => change({ data: { for: name } })}
            none={say('Everybody', '全員')}
          />
        )}
      </Disclosure>
    </div>
  );
}
