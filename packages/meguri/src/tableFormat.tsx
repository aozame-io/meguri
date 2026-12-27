/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';

import { ArrowLeftIcon } from '#icons';
import { useLayoutEffect, useRef } from '#jsx';
import { Button, Muted } from '#najimu-ui';

import { cx } from './cx';
import { ColumnRows, DataProblems, TableRows } from './dataTablePart';
import { RelationPart } from './relationPart';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TableFormatProps = { editor: Editor; commands: Commands; words: DiagramWords };
type Chosen = NonNullable<ReturnType<Commands['dataTable']>>;
/** Both beside each other. Without room for that, the column stands in place of its table. */
function TableAndColumn(props: TableFormatProps & { chosen: Chosen }) {
  const { editor, words, chosen } = props;
  const { table, column } = chosen;
  const ref = useRef<HTMLDivElement>(null);
  /** What led to the column, for the way back. */
  const fromRef = useRef<HTMLElement | null>(null);
  const columnId = column?.id;
  // Where one takes the place of the other, the keyboard goes along: else it would be on what is out of sight
  useLayoutEffect(() => {
    const [side, other] = ref.current?.children ?? [];
    const isIn = side?.contains(document.activeElement) === true;
    if (columnId === undefined) fromRef.current?.focus();
    else if (isIn && getComputedStyle(side).display === 'none')
      other?.querySelector('button')?.focus();
    fromRef.current = null;
  }, [columnId]);
  return (
    <div ref={ref} className={cx(s['beside'], column !== undefined && s['of-column'])}>
      <div>
        <TableRows key={table.id} {...props} />
      </div>
      <div>
        {column === undefined ? (
          <section className={s['part']}>
            <Muted>{words.chooseColumn}</Muted>
          </section>
        ) : (
          <>
            <div className={s['back']}>
              <Button
                size="s"
                onClick={() => {
                  const [side] = ref.current?.children ?? [];
                  fromRef.current =
                    side?.querySelector<HTMLElement>('[aria-current="true"]') ?? null;
                  editor.select([table.id]);
                }}
              >
                <ArrowLeftIcon />
                {words.toTable}
              </Button>
            </div>
            <ColumnRows key={column.id} {...props} />
          </>
        )}
      </div>
    </div>
  );
}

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
  return <TableAndColumn {...props} chosen={chosen} />;
}
