/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The history of the tables: a list, and what one of them did. */
import { Badge, Card, Muted } from '@najimu/ui/preact';

import { Changes } from './changes';
import { Listing } from './listing';
import { numberOf } from './migrations';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Migration } from './store';
import { lang, say } from './words';

export const MIGRATIONS = 'migrations';
const LIST = { part: 'database', view: MIGRATIONS } as const;
const FORM = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' });
const timeOf = ({ at }: Migration): string => FORM.format(new Date(at));
const titleOf = (one: Migration): string => `${numberOf(one)} ${one.name}`;

/** Whether the database has it. */
function State({ isIn }: { isIn: boolean }) {
  return isIn ? (
    <Badge tone="success">{say('Applied', '反映済み')}</Badge>
  ) : (
    <Badge>{say('Taken back', '戻した')}</Badge>
  );
}

export function Migrations({ kept: { migrations, applied } }: Pick<PartProps, 'kept'>) {
  return (
    <>
      <Listing
        label={say('Migrations', 'マイグレーション')}
        heads={[say('State', '状態'), say('Time', '日時')]}
        items={migrations.toReversed().map((one) => ({
          id: one.id,
          name: titleOf(one),
          href: linkTo({ ...LIST, more: [one.id] }),
          says: [<State key="state" isIn={applied.includes(one.id)} />, timeOf(one)],
        }))}
        none=""
      />
      <Muted>
        {say(
          'Each change of the tables that the DB got is kept here, in its order. A snapshot has the data of one time; a migration says what was changed.',
          'テーブルの変更を反映するたびに、順番に 1 件ずつ残ります。スナップショットは「そのときのデータ」、マイグレーションは「何を変えたか」の記録です。',
        )}
      </Muted>
    </>
  );
}

export function OneMigration({ migration, kept }: PartProps & { migration: Migration }) {
  return (
    <>
      <Head back={linkTo(LIST)} title={titleOf(migration)} />
      <Muted>
        {[timeOf(migration), migration.by].filter((one) => one !== undefined).join(' ・ ')}{' '}
        <State isIn={kept.applied.includes(migration.id)} />
      </Muted>
      <Card>
        <div className="changes">
          <Changes all={migration.changes} />
        </div>
      </Card>
      {migration.up !== undefined && (
        <Card>
          <pre className="code">{migration.up}</pre>
        </Card>
      )}
    </>
  );
}
