/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The tables as an ER diagram, to be changed there. */
import { Muted } from '@najimu/ui/preact';
import { DiagramEditor } from 'meguri/preact';

import type { PartProps } from './part';
import { say } from './words';

export function TableDrawing({ kept, tables }: Pick<PartProps, 'kept' | 'tables'>) {
  return (
    <>
      <DiagramEditor
        className="editor"
        label={say('The ER diagram of the database', 'DB の ER 図')}
        name="database"
        only="database"
        diagram={kept.draft ?? kept.database}
        onChange={kept.changeDraft}
      />
      {!tables.some(({ fields }) => fields.some(({ refers }) => refers !== undefined)) && (
        <Muted>
          {say(
            'For a relation, choose a table, and drag the arrow beside it to the table that refers to it. Press a column or a line twice to change it.',
            'リレーションは、テーブルを選んで、横の矢印を参照する側のテーブルまで引くと作れます。列や線は、2 回押すと設定が開きます。',
          )}
        </Muted>
      )}
    </>
  );
}
