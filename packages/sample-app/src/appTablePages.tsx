/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** What the app itself keeps, among the tables: to look at, as it is changed where it is made. */
import { Heading, Muted } from '@najimu/ui/preact';

import { isOfApp } from './appTables';
import { Listing } from './listing';
import { Head, type PartProps } from './part';
import { linkTo } from './route';
import { RowsPart } from './rowsPart';
import type { Look } from './settings';
import { askedBy } from './summary';
import type { Table } from './tables';
import { say } from './words';

export function AppTableList({ library, look }: Pick<PartProps, 'library'> & { look: Look }) {
  return (
    <>
      <Heading level={2}>{say('What this app keeps', 'アプリのデータ')}</Heading>
      <Muted>
        {say(
          'The boards and flows, as they are now. A board can list them.',
          'ボードとフローの一覧です。ボードに表やカードで出して、目次のように使えます。',
        )}
      </Muted>
      <Listing
        look={look}
        label={say('What this app keeps', 'アプリのデータ')}
        heads={[say('Fields', '項目'), say('Rows', 'データ')]}
        items={library.sources
          .filter(({ id }) => isOfApp(id))
          .map(({ id, title, fields }) => ({
            id,
            name: title,
            href: linkTo({ part: 'database', id }),
            says: [String(fields.length), String(library.rowsOf(id).length)],
          }))}
        none=""
      />
    </>
  );
}
export function OneAppTable({ table, library, kept, user }: PartProps & { table: Table }) {
  const data = { table: table.id };
  return (
    <>
      <Head back={linkTo({ part: 'database' })} title={table.title} />
      <Muted>
        {say(
          'It is only looked at here: it follows what is made in the app.',
          'ここでは見るだけです。ボードやフローを変えると、自動で変わります。',
        )}
      </Muted>
      <div className="shown">
        <RowsPart
          title={table.title}
          asked={askedBy(data, library.sources)}
          data={data}
          library={library}
          kept={kept}
          user={user}
          hrefFor={undefined}
        />
      </div>
    </>
  );
}
