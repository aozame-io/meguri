/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** A migration as SQL, for a DB outside of this app. */
import { Card, CodeBlock, CopyButton, Disclosure, Muted } from '@najimu/ui/preact';
import { writeSqlChanges, type Diagram } from 'meguri/preact';
import { useMemo } from 'preact/hooks';

import { say } from './words';

const [THERE, BACK] = [say('There', '進める'), say('Back', '戻す')];
type Props = {
  before: Diagram;
  after: Diagram;
  /** Whether code moved the rows. SQL has nothing of it. */
  hasCode: boolean;
};
export function MigrationSql({ before, after, hasCode }: Props) {
  const both = useMemo(
    () =>
      [
        { title: THERE, sql: writeSqlChanges(before, after) },
        { title: BACK, sql: writeSqlChanges(after, before) },
      ].filter(({ sql }) => sql !== ''),
    [before, after],
  );
  if (both.length === 0) return null;
  return (
    <Card>
      <Disclosure title={say('As SQL (PostgreSQL)', 'SQL で見る（PostgreSQL）')}>
        <div className="changes">
          <Muted>
            {hasCode
              ? say(
                  'This is only the change of the tables. What the JavaScript does with the data is not in it: write that in SQL where it says “Here goes what moves the data”, or the data of dropped columns is lost.',
                  'SQL に入るのは、テーブルの形の変更だけです。JavaScript でデータを移す部分は入りません。「Here goes what moves the data」の行に、同じことをする SQL を書き足してください。書かずに流すと、消える列のデータは失われます。',
                )
              : say(
                  'This is only the change of the tables. Where data has to be moved or filled in, write that where it says “Here goes what moves the data”.',
                  'SQL に入るのは、テーブルの形の変更だけです。データを移す、空の値を埋めるといった処理が要るときは、「Here goes what moves the data」の行に書き足してください。',
                )}
          </Muted>
          {both.map(({ title, sql }) => (
            <section key={title}>
              <div className="titled">
                <h3>{title}</h3>
                <CopyButton text={sql} />
              </div>
              <CodeBlock label={`SQL: ${title}`}>{sql}</CodeBlock>
            </section>
          ))}
        </div>
      </Disclosure>
    </Card>
  );
}
