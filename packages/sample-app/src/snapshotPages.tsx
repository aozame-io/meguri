/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The database as it was at some time: to look at what has changed since, and to come back to it. */
import { CameraIcon } from '@najimu/icons/preact';
import {
  Button,
  Card,
  ConfirmDialog,
  FormField,
  Muted,
  Notice,
  Stack,
  TextField,
} from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';

import { Changes } from './changes';
import { changesIn } from './draft';
import { Listing } from './listing';
import { More } from './more';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import { changesOf, KEPT, KEPT_OF_DATA, TOGETHER } from './snapshots';
import type { Rows, Snapshot } from './store';
import { tablesOf } from './tables';
import { useDiagram } from './useDiagram';
import { usersOf } from './users';
import { lostIn } from './views';
import { lang, NAME, say } from './words';

export const SNAPSHOTS = 'snapshots';
const LIST = { part: 'database', view: SNAPSHOTS } as const;
const BEFORE: Readonly<Record<Exclude<Snapshot['why'], 'hand' | 'data'>, string>> = {
  apply: say('Before changes were applied', '変更を反映する前'),
  back: say('Before a migration was taken back', 'マイグレーションを戻す前'),
  delete: say('Before a table was deleted', 'テーブルを削除する前'),
  restore: say('Before going back', '前の状態に戻す前'),
};
const nameOf = ({ why, name = '' }: Snapshot): string => {
  if (why === 'data') return say(`Before data of ${name} changed`, `「${name}」のデータを変える前`);
  return why === 'hand' ? name : BEFORE[why];
};
const FORM = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
const timeOf = ({ at }: Snapshot): string => FORM.format(new Date(at));
const SCOPE = say(
  'A snapshot has the tables and their rows. Boards, flows, views and cards on their way stay as they are when you go back.',
  'スナップショットに入るのは、テーブルの形とデータです。戻しても、ボード、フロー、ビュー、途中のカードはそのままです。',
);

export function TakeSnapshot({ kept, user }: Pick<PartProps, 'kept' | 'user'>) {
  const dialog = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const first = say('By hand', '手動で取得');
  return (
    <>
      <Button tone="primary" opens={dialog}>
        <CameraIcon />
        {say('Take a snapshot', 'スナップショットを取る')}
      </Button>
      <ConfirmDialog
        id={dialog}
        title={say('Take a snapshot of the DB now?', 'いまの DB のスナップショットを取りますか？')}
        description={
          <FormField label={NAME}>
            {(control) => <TextField {...control} ref={nameRef} defaultValue={first} />}
          </FormField>
        }
        confirmLabel={say('Take it', '取る')}
        tone="primary"
        onConfirm={() => {
          const name = nameRef.current?.value.trim() ?? '';
          void kept.takeSnapshot(name === '' ? first : name, user?.name);
        }}
      />
    </>
  );
}

export function Snapshots({ kept }: Pick<PartProps, 'kept'>) {
  return (
    <>
      <Listing
        label={say('Snapshots', 'スナップショット')}
        heads={[say('Time', '日時'), say('Rows', 'データ')]}
        items={kept.snapshots.toReversed().map((one) => ({
          id: one.id,
          name: nameOf(one),
          href: linkTo({ ...LIST, more: [one.id] }),
          says: [timeOf(one), String(one.size)],
        }))}
        none={say('There is no snapshot yet.', 'まだスナップショットがありません。')}
        renderMore={(id) => {
          const one = kept.snapshots.find((other) => other.id === id);
          return one === undefined ? null : (
            <More
              name={`${nameOf(one)} ${timeOf(one)}`}
              removal={{
                says: say('It cannot be gone back to any more.', 'この状態には戻せなくなります。'),
                onRemove: () => void kept.removeSnapshot(id),
              }}
            />
          );
        }}
      />
      <Muted>{SCOPE}</Muted>
      <Muted>
        {say(
          `One is taken before data changes, and before the tables do. Changes of data within ${String(TOGETHER)} minutes share one, but a deletion always gets its own. The newest ${String(KEPT_OF_DATA)} for data and ${String(KEPT)} for tables are kept.`,
          `データを変える前と、テーブルの変更を反映する前に、自動で取ります。${String(TOGETHER)} 分以内に続けて変えたデータは 1 個にまとめ、削除の前には必ず取ります。残るのは、データの分が新しい ${String(KEPT_OF_DATA)} 個、テーブルの変更の分が ${String(KEPT)} 個までです。`,
        )}
      </Muted>
    </>
  );
}

/** What is in the rows now and was not then, or the other way round. */
function rowChanges({ kept, tables }: PartProps, rows: Rows): string[] {
  const others = changesOf(kept.rows, rows);
  return tables.flatMap(({ id, title }) => {
    const [now, then] = [kept.rows[id] ?? [], rows[id]];
    if (then === undefined || !Object.hasOwn(others, id)) return [];
    return now.length === then.length
      ? [say(`${title}: other values`, `「${title}」のデータの内容が変わります。`)]
      : [
          say(
            `${title}: ${String(then.length)} rows instead of ${String(now.length)}`,
            `「${title}」のデータが ${String(now.length)} 件から ${String(then.length)} 件になります。`,
          ),
        ];
  });
}

function Read({
  snapshot,
  database,
  rows,
  ...props
}: PartProps & { snapshot: Snapshot; database: Diagram; rows: Rows }) {
  const { kept, user, tables, go } = props;
  const dialog = useId();
  const changes = [
    ...changesIn(kept.database, database, kept.rows),
    ...lostIn(kept.views, tables, tablesOf(database)).map(
      (text) => ({ kind: 'gone', text }) as const,
    ),
    ...rowChanges(props, rows).map((text) => ({ kind: 'other', text }) as const),
  ];
  const known = new Set(tablesOf(database).map(({ id }) => id));
  const missing = tables
    .filter(({ id }) => !known.has(id))
    .flatMap(({ id, title }) => usersOf(kept, id).map((name) => ({ title, name })));
  const back = say('Go back to this', 'この状態に戻す');
  return (
    <>
      <Head back={linkTo(LIST)} title={nameOf(snapshot)}>
        <Button tone="primary" opens={dialog} disabled={changes.length === 0}>
          {back}
        </Button>
      </Head>
      <Muted>
        {[timeOf(snapshot), snapshot.by].filter((one) => one !== undefined).join(' ・ ')}
      </Muted>
      {missing.length > 0 && (
        <Notice tone="warning">
          {say(
            `These use a table that was not there then, and have to be changed: ${missing.map(({ name, title }) => `${name} (${title})`).join(', ')}`,
            `次のものは、このときに無かったテーブルを使っています。戻したあとで直してください：${missing.map(({ name, title }) => `${name}（${title}）`).join('、')}`,
          )}
        </Notice>
      )}
      <Card>
        {changes.length === 0 ? (
          <Muted>{say('The DB is the same now.', 'いまの DB と同じです。')}</Muted>
        ) : (
          <Stack className="changes" gap="m">
            <Changes all={changes} />
          </Stack>
        )}
      </Card>
      <Muted>{SCOPE}</Muted>
      <ConfirmDialog
        id={dialog}
        title={say('Go back to this DB?', 'DB をこの状態に戻しますか？')}
        description={say(
          `What the DB is now gets a snapshot too, so you can come back.${kept.draft === undefined ? '' : ' Changes that are not applied yet are discarded.'}`,
          `いまの状態も自動でスナップショットに残るので、取り返せます。${kept.draft === undefined ? '' : 'まだ反映していない変更は取り消されます。'}`,
        )}
        confirmLabel={back}
        tone="primary"
        onConfirm={() => {
          go(LIST);
          void kept.restore(database, rows, { applied: snapshot.applied, by: user?.name });
        }}
      />
    </>
  );
}

/** Only the snapshot that is opened brings its rows here. */
function useRows({ kept, snapshot: { id } }: PartProps & { snapshot: Snapshot }) {
  const { rowsOfSnapshot } = kept;
  const [rows, setRows] = useState<Rows>();
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => {
    let isLeft = false;
    const start = async (): Promise<void> => {
      try {
        const read = await rowsOfSnapshot(id);
        if (!isLeft) setRows(read);
      } catch (error) {
        console.error(error);
        if (!isLeft) setHasFailed(true);
      }
    };
    void start();
    return () => {
      isLeft = true;
    };
  }, [rowsOfSnapshot, id]);
  return { rows, hasFailed };
}
export function OneSnapshot(props: PartProps & { snapshot: Snapshot }) {
  const { database: text } = props.snapshot;
  const database = useDiagram(text);
  const { rows, hasFailed } = useRows(props);
  if (hasFailed)
    return (
      <>
        <Head back={linkTo(LIST)} title={nameOf(props.snapshot)} />
        <Notice tone="danger" alert>
          {say(
            'It could not be read. Open it again.',
            '読み込めませんでした。開き直してください。',
          )}
        </Notice>
      </>
    );
  return database === undefined || rows === undefined ? null : (
    <Read {...props} database={database} rows={rows} />
  );
}
