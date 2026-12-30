/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  type Commands,
  type DataTable,
  type Editor,
  type Line,
  ThingId,
  sure,
} from '@meguri-dev/core';
import { arrowOf, databaseIn, keyOfArrow, withLine } from '@meguri-dev/core/internal';

import { TrashIcon } from '#icons';
import { Button, Choice, Heading, Muted } from '#najimu-ui';

import { cx } from './cx';
import { OnDeleteRow } from './dataTablePart';
import { ChooseRow } from './fields';
import { titleOf } from './titleOf';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** How many of the one side belong to one of the other. */
const COUNTS = ['ERone', 'ERmandOne', 'ERzeroToOne', 'ERmany', 'ERoneToMany', 'ERzeroToMany'];

type RelationProps = { editor: Editor; commands: Commands; words: DiagramWords; line: Line };
/** A line that no single column stands for: its signs are all that is known of it. */
function SignRows({ editor, words, line }: Omit<RelationProps, 'commands'>) {
  const { tables } = databaseIn(editor.page());
  const tableAt = (id: string | undefined): DataTable | undefined =>
    tables.find((table) => table.id === id || table.columns.some((column) => column.id === id));
  return (
    <>
      {(['start', 'end'] as const).map((end) => {
        const now = keyOfArrow(line[end]);
        const names = COUNTS.includes(now) ? COUNTS : [...COUNTS, now];
        const table = tableAt((end === 'start' ? line.from : line.to).thing);
        return (
          <ChooseRow
            key={end}
            label={
              table === undefined
                ? words[end === 'start' ? 'lineStart' : 'lineEnd']
                : titleOf(table)
            }
            value={now}
            options={names.map((name) => [name, words.arrowNames[name] ?? name])}
            onChange={(key) =>
              editor.edit((page) => withLine(page, [line.id], { [end]: arrowOf(key, line[end]) }))
            }
          />
        );
      })}
    </>
  );
}

/** What the chosen line says of two tables, in words. How it looks follows from that. */
export function RelationPart({ editor, commands, words, line }: RelationProps) {
  const relation = commands.relation();
  const { relation: told } = words;
  const { child, parent, column } = relation ?? {};
  const isMain = column?.keys.includes('PK') === true;
  const isOne =
    column?.keys.includes('UK') === true ||
    (isMain && child?.columns.filter(({ keys }) => keys.includes('PK')).length === 1);
  return (
    <section className={cx(s['part'], s['relation'])} aria-label={words.dataRelation}>
      <Heading level={3} className={s['title']}>
        {words.dataRelation}
      </Heading>
      {child === undefined || parent === undefined || relation === undefined ? null : (
        <>
          <ChooseRow
            label={told.column(titleOf(child))}
            value={column?.id ?? ''}
            options={[
              ...(column === undefined ? [['', words.noTable] as const] : []),
              ...child.columns.map((one) => [one.id, titleOf(one)] as const),
            ]}
            onChange={(id) => commands.referBy(sure(ThingId, id))}
          />
          {column === undefined ? null : (
            <>
              <ChooseRow
                label={words.refersTo}
                value={parent.id}
                options={databaseIn(editor.page()).tables.map(
                  (one) => [one.id, titleOf(one)] as const,
                )}
                onChange={(id) => commands.referTo(id)}
              />
              {isMain ? null : (
                <ChooseRow
                  label={told.count}
                  value={isOne ? 'one' : 'many'}
                  options={(['many', 'one'] as const).map((how) => [how, told.counts[how]])}
                  onChange={(how) => commands.keyColumn('UK', how === 'one')}
                />
              )}
              <Muted>{told.says[isOne ? 'one' : 'many'](titleOf(parent), titleOf(child))}</Muted>
              {isMain ? null : (
                <Choice
                  type="checkbox"
                  checked={column.keys.includes('NN')}
                  onChange={(on: boolean) => commands.keyColumn('NN', on)}
                >
                  {told.needed}
                </Choice>
              )}
              <OnDeleteRow commands={commands} words={words} onDelete={relation.onDelete} />
            </>
          )}
        </>
      )}
      {column === undefined ? <SignRows editor={editor} words={words} line={line} /> : null}
      <Button size="s" onClick={() => commands.remove()}>
        <TrashIcon />
        {told.remove}
      </Button>
    </section>
  );
}
