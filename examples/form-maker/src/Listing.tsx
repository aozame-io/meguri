/** What was filled in, as a board lists it: a table, and where there is no room for one a card for each. */
import { DataTable, SegmentedControl, type Column } from '@najimu/ui/react';
import type { Diagram } from 'meguri/react';

import { entriesOn, shownIn, valueOf, type Board, type BoardColumn } from './board';
import type { Entry } from './kept';
import { momentOf, saidOf } from './said';
import { lang, say } from './words';

const FILTERS: Readonly<Record<string, Column<Entry>['filter']>> = {
  number: 'number',
  date: 'date',
  list: 'select',
  one: 'select',
  yes: 'select',
  scale: 'select',
};
const shown = ({ part }: BoardColumn, { answers, at }: Entry): string =>
  part === undefined ? momentOf(at) : saidOf(part, answers[part.id]);

type ChoiceProps = {
  boards: readonly Board[];
  chosen: Board;
  onChoose: (id: string) => void;
};
export const BoardChoice = ({ boards, chosen, onChoose }: ChoiceProps) =>
  boards.length < 2 ? (
    <h2>{chosen.name}</h2>
  ) : (
    <div className="choice">
      <SegmentedControl
        label={say('Board', '一覧')}
        items={boards.map(({ id, name }) => ({ id, title: name }))}
        value={chosen.id}
        onChange={onChoose}
      />
    </div>
  );

type Props = {
  board: Board;
  form: Diagram;
  entries: readonly Entry[];
  onOpen: (id: string) => void;
};
export function Listing({ board, form, entries, onOpen }: Props) {
  const rows = entriesOn(board, form, entries);
  const columns = shownIn(board, form);
  const [first] = columns;
  const empty = (
    <p className="soft">
      {entries.length === 0
        ? say(
            'Nothing was filled in yet. What you save under “Fill in” is here.',
            'まだ何もありません。「入力」で保存したものが、ここに並びます。',
          )
        : say('Nothing has this answer.', 'この条件に合うものはありません。')}
    </p>
  );
  if (first === undefined)
    return <p className="soft">{say('The board shows no column.', '出す項目がありません。')}</p>;
  if (rows.length === 0) return empty;
  const said = (column: BoardColumn, entry: Entry): string => shown(column, entry) || '—';
  const sum = (column: BoardColumn, all: readonly Entry[]): string =>
    column.part === undefined
      ? ''
      : saidOf(
          column.part,
          String(all.reduce((total, { answers }) => total + Number(answers[column.id] ?? 0), 0)),
        );
  return (
    <div className="listing">
      <div className="table">
        <DataTable
          // Another order in the board is the one to begin with again
          key={`${board.id} ${board.sort.by} ${board.sort.isDown}`}
          label={board.name}
          locale={lang}
          rows={rows}
          defaultSort={{
            column: board.sort.by,
            direction: board.sort.isDown ? 'descending' : 'ascending',
          }}
          columns={columns.map((column, i) => {
            const isNumber = column.part?.kind === 'number';
            return {
              id: column.id,
              title: column.title,
              cell: (entry: Entry) =>
                i === 0 ? (
                  <button type="button" className="open" onClick={() => onOpen(entry.id)}>
                    {said(column, entry)}
                  </button>
                ) : (
                  said(column, entry)
                ),
              value: (entry: Entry) => valueOf(column, entry),
              sortable: true,
              filter: FILTERS[column.part?.kind ?? 'date'] ?? 'text',
              end: isNumber,
              nowrap: column.part === undefined || isNumber || column.part.kind === 'date',
              ...(isNumber &&
                board.sums === true && { total: (all: readonly Entry[]) => sum(column, all) }),
            };
          })}
        />
      </div>
      <ul className="cards">
        {rows.map((entry) => (
          <li key={entry.id}>
            <button type="button" className="entry" onClick={() => onOpen(entry.id)}>
              {columns.map((column) => (
                <span key={column.id} className="line">
                  <span className="soft">{column.title}</span> <span>{said(column, entry)}</span>
                </span>
              ))}
            </button>
          </li>
        ))}
        {board.sums === true &&
          columns
            .filter(({ part }) => part?.kind === 'number')
            .map((column) => (
              <li key={column.id} className="line">
                <span className="soft">{say(`Sum: ${column.title}`, `${column.title}の合計`)}</span>{' '}
                <span>{sum(column, rows)}</span>
              </li>
            ))}
      </ul>
    </div>
  );
}
