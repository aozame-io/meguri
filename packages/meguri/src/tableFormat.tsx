/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';

import { ArrowLeftIcon } from '#icons';
import { Button, Muted } from '#najimu-ui';

import { cx } from './cx';
import { ColumnRows, DataProblems, TableRows } from './dataTablePart';
import { RelationPart } from './relationPart';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TableFormatProps = { editor: Editor; commands: Commands; words: DiagramWords };
/** The panel where only tables are drawn: what the chosen one is made of. It has no look or size of its own. */
export function TableFormat({ editor, commands, words }: TableFormatProps) {
  const props = { editor, commands, words };
  const [line, second] = editor.chosen();
  const chosen = commands.dataTable();
  if (line?.kind === 'line' && second === undefined)
    return <RelationPart key={line.id} {...props} line={line} />;
  if (chosen === undefined)
    return (
      <>
        <section className={s['part']}>
          <Muted>{words.addTableHint}</Muted>
        </section>
        <DataProblems {...props} />
      </>
    );
  const { table, column } = chosen;
  // Without room for both, the column stands in place of its table
  return (
    <div className={cx(s['beside'], column !== undefined && s['of-column'])}>
      <div>
        <TableRows key={table.id} {...props} chosen={chosen} />
      </div>
      <div>
        {column === undefined ? (
          <section className={s['part']}>
            <Muted>{words.chooseColumn}</Muted>
          </section>
        ) : (
          <>
            <div className={s['back']}>
              <Button size="s" onClick={() => editor.select([table.id])}>
                <ArrowLeftIcon />
                {words.toTable}
              </Button>
            </div>
            <ColumnRows key={column.id} {...props} chosen={chosen} />
          </>
        )}
      </div>
    </div>
  );
}
