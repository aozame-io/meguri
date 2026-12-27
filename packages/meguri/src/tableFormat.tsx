/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor, Line } from '@meguri-dev/core';
import { arrowOf, databaseIn, keyOfArrow, withLine } from '@meguri-dev/core/internal';

import { Muted } from '#najimu-ui';

import { DataProblems, DataTablePart } from './dataTablePart';
import { ChooseRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/** How many of the one side belong to one of the other. */
const COUNTS = ['ERone', 'ERmandOne', 'ERzeroToOne', 'ERmany', 'ERoneToMany', 'ERzeroToMany'];

type TableFormatProps = { editor: Editor; commands: Commands; words: DiagramWords };
function Relation({ editor, words, line }: Omit<TableFormatProps, 'commands'> & { line: Line }) {
  const { tables } = databaseIn(editor.page());
  const nameAt = (id: string | undefined): string | undefined =>
    tables.find((table) => table.id === id || table.columns.some((column) => column.id === id))
      ?.name;
  return (
    <section className={s['part']} aria-label={words.dataRelation}>
      <h3 className={s['title']}>{words.dataRelation}</h3>
      {(['start', 'end'] as const).map((end) => {
        const now = keyOfArrow(line[end]);
        const names = COUNTS.includes(now) ? COUNTS : [...COUNTS, now];
        const at = end === 'start' ? line.from : line.to;
        return (
          <ChooseRow
            key={end}
            label={nameAt(at.thing) ?? (end === 'start' ? words.lineStart : words.lineEnd)}
            value={now}
            options={names.map((name) => [name, words.arrowNames[name] ?? name])}
            onChange={(key) =>
              editor.edit((page) => withLine(page, [line.id], { [end]: arrowOf(key, line[end]) }))
            }
          />
        );
      })}
    </section>
  );
}

/** The panel where only tables are drawn: what the chosen one is made of. It has no look or size of its own. */
export function TableFormat({ editor, commands, words }: TableFormatProps) {
  const [chosen, second] = editor.chosen();
  if (chosen?.kind === 'line' && second === undefined)
    return <Relation key={chosen.id} editor={editor} words={words} line={chosen} />;
  if (commands.dataTable() !== undefined)
    return <DataTablePart editor={editor} commands={commands} words={words} />;
  return (
    <>
      <section className={s['part']}>
        <Muted>{words.addTableHint}</Muted>
      </section>
      <DataProblems editor={editor} commands={commands} words={words} />
    </>
  );
}
