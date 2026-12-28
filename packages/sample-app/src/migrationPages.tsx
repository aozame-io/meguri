/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The history of the tables: a list, what one of them did, and the way back from it. */
import { Badge, ButtonLink, Card, CodeBlock, Link, Muted, Notice, Stack } from '@najimu/ui/preact';
import type { Diagram } from 'meguri/preact';

import { Changes } from './changes';
import { isSameDatabase } from './draft';
import { Listing } from './listing';
import { FIRST, isOneWay, numberOf } from './migrations';
import { MigrationText } from './migrationText';
import { Moving, type Tried } from './moving';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import type { Migration } from './store';
import { DOWN, hasDown, UP } from './trial';
import { useDiagram } from './useDiagram';
import type { Kept } from './useKept';
import { lang, say } from './words';

export const MIGRATIONS = 'migrations';
const LIST = { part: 'database', view: MIGRATIONS } as const;
/** The page on which one is taken back or applied again. */
const MOVE = 'move';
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
          'Each change of the tables that the DB got is kept here, in its order. Open the newest to take it back: what was filled in since stays. A snapshot brings all data back to one time.',
          'テーブルの変更を反映するたびに、順番に 1 件ずつ残ります。いちばん新しいものを開くと、その変更だけを戻せます（あとから入力したデータは残ります）。スナップショットは、データもまるごと「そのとき」に戻します。',
        )}
      </Muted>
    </>
  );
}

/** Why it can neither be taken back nor applied again now. */
function whyNot({ id }: Migration, { applied, draft }: Kept, isFit: boolean): string | undefined {
  if (id === FIRST) return say('The history begins with it.', 'ここから記録が始まっています。');
  const isIn = applied.includes(id);
  if (isIn && applied.at(-1) !== id)
    return say(
      'They are taken back one by one, from the newest on.',
      '戻せるのは、いちばん新しいものから順番にです。',
    );
  if (!isIn && !isFit)
    return say(
      'It can be applied again only when the tables are as they were before it.',
      'もう一度反映できるのは、テーブルがこの変更の前と同じ形のときだけです。',
    );
  return draft === undefined
    ? undefined
    : say(
        'There are changes that the DB does not have yet. Apply or discard them first.',
        'まだ反映していない変更があります。先に反映するか、取り消してください。',
      );
}

type OneProps = PartProps & { migration: Migration };
export function OneMigration(props: OneProps) {
  const { migration, kept, route } = props;
  const [before, after] = [useDiagram(migration.from), useDiagram(migration.to)];
  if (before === undefined || after === undefined)
    return <Head back={linkTo(LIST)} title={titleOf(migration)} />;
  const isIn = kept.applied.includes(migration.id);
  const why = whyNot(migration, kept, isSameDatabase(kept.database, before));
  if (route.more?.[1] === MOVE && why === undefined)
    return <Move key={migration.id} {...props} isIn={isIn} next={isIn ? before : after} />;
  return (
    <>
      <Head back={linkTo(LIST)} title={titleOf(migration)}>
        {why === undefined && (
          <ButtonLink href={linkTo({ ...LIST, more: [migration.id, MOVE] })}>
            {isIn
              ? say('Take it back', 'この変更を戻す')
              : say('Apply it again', 'もう一度反映する')}
          </ButtonLink>
        )}
      </Head>
      <Muted>
        {[timeOf(migration), migration.by].filter((one) => one !== undefined).join(' ・ ')}{' '}
        <State isIn={isIn} />
      </Muted>
      <Card>
        <Stack className="changes" gap="m">
          <Changes all={migration.changes} />
        </Stack>
      </Card>
      {migration.code !== undefined && (
        <Card>
          <CodeBlock label="JavaScript">{migration.code}</CodeBlock>
        </Card>
      )}
      <MigrationText migration={migration} before={before} after={after} />
      {why !== undefined && <Muted>{why}</Muted>}
    </>
  );
}

function Move({
  migration,
  kept,
  user,
  go,
  isIn,
  next,
}: OneProps & { isIn: boolean; next: Diagram }) {
  const by = user?.name;
  const { code } = migration;
  const move = async (tried: Tried): Promise<void> => {
    const told = { by, code: tried.code, ...(!isIn && { said: tried.said }) };
    const done = await kept.moveOver(tried.trial.rows, tried.rows, {
      database: next,
      migration: { ...migration, ...told, by: migration.by },
      by,
    });
    if (done) go(LIST);
  };
  const isLacking = isIn && isOneWay(migration);
  return (
    <Moving
      kept={kept}
      by={by}
      title={
        isIn
          ? say(`Take back ${numberOf(migration)}`, `${numberOf(migration)} を戻す`)
          : say(`Apply ${numberOf(migration)} again`, `${numberOf(migration)} をもう一度反映する`)
      }
      back={linkTo({ ...LIST, more: [migration.id] })}
      does={isIn ? say('Take it back', '戻す') : say('Apply', '反映する')}
      next={next}
      name={isIn ? DOWN : UP}
      code={isIn && !hasDown(code) ? undefined : code}
      begun={isIn ? code : undefined}
      onApply={(tried) => void move(tried)}
      lacking={
        isLacking ? (
          <Notice tone="warning">
            {say(
              'It cannot be taken back by itself: data went away or was moved by code, and there is no way back written. Write one in JavaScript, or go back to a snapshot: ',
              'そのままでは戻せません。データが消えたか、コードで移していて、戻し方が書かれていないためです。JavaScript で戻し方を書くか、スナップショットから戻してください：',
            )}
            <Link href={linkTo({ part: 'database', view: 'snapshots' })}>
              {say('Snapshots', 'スナップショット')}
            </Link>
          </Notice>
        ) : undefined
      }
    />
  );
}
