/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A migration as text, for a DB outside of this app: a file for any kind of DB, or SQL. */
import { Card, CodeBlock, CopyButton, Disclosure, Heading, Muted, Stack } from '@najimu/ui/preact';
import { writeSqlChanges, type Diagram } from 'meguri/preact';
import { useMemo, useState } from 'preact/hooks';

import { OneOf } from './oneOf';
import { writePlain } from './plainMigration';
import type { Migration } from './store';
import { say } from './words';

const [PLAIN, SQL] = ['plain', 'sql'] as const;
const FORMS = [
  [PLAIN, say('JavaScript (any DB)', 'JavaScript（DB を選ばない）')],
  [SQL, 'SQL (PostgreSQL)'],
] as const;
type Props = { migration: Migration; before: Diagram; after: Diagram };

/** What SQL cannot have of it. */
const lackOf = ({ code }: Migration): string =>
  code === undefined
    ? say(
        'This is only the change of the tables. Where data has to be moved or filled in, write that where it says “Here goes what moves the data”.',
        'SQL に入るのは、テーブルの形の変更だけです。データを移す、空の値を埋めるといった処理が要るときは、「Here goes what moves the data」の行に書き足してください。',
      )
    : say(
        'This is only the change of the tables. What the JavaScript does with the data is not in it: write that in SQL where it says “Here goes what moves the data”, or the data of dropped columns is lost.',
        'SQL に入るのは、テーブルの形の変更だけです。JavaScript でデータを移す部分は入りません。「Here goes what moves the data」の行に、同じことをする SQL を書き足してください。書かずに実行すると、消える列のデータは失われます。',
      );

export function MigrationText({ migration, before, after }: Props) {
  const [form, setForm] = useState<string>(PLAIN);
  const isPlain = form === PLAIN;
  const texts = useMemo(
    () =>
      isPlain
        ? [{ title: 'JavaScript', text: writePlain(migration, before, after) }]
        : [
            { title: say('There', '進める'), text: writeSqlChanges(before, after) },
            { title: say('Back', '戻す'), text: writeSqlChanges(after, before) },
          ].filter(({ text }) => text !== ''),
    [isPlain, migration, before, after],
  );
  return (
    <Card>
      <Disclosure title={say('Take it to another DB', 'ほかの DB へ書き出す')}>
        <Stack className="changes" gap="m">
          <OneOf label={say('Form', '形式')} value={form} options={FORMS} onChoose={setForm} />
          <Muted>
            {isPlain
              ? say(
                  'The tables before and after, and the code that moves the rows, for a DB with or without SQL.',
                  '前と後のテーブルの形と、データを移すコードです。SQL を使わない DB でも使えます。',
                )
              : lackOf(migration)}
          </Muted>
          {texts.length === 0 && (
            <Muted>{say('Nothing changes in SQL.', 'SQL で変わるところはありません。')}</Muted>
          )}
          {texts.map(({ title, text }) => (
            <section key={title}>
              <Stack row align="between">
                <Heading level={3}>{title}</Heading>
                <CopyButton text={text} />
              </Stack>
              <CodeBlock label={title}>{text}</CodeBlock>
            </section>
          ))}
        </Stack>
      </Disclosure>
    </Card>
  );
}
