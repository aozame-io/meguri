/** The page where a board is made: which answers it lists, in what order, and of which entries. */
import { Button, Choice, FormField, Select, SortableList, TextField } from '@najimu/ui/react';
import type { Diagram } from 'meguri/react';
import { useState, type ReactNode } from 'react';

import { columnsFor, entriesOn, newBoard, pickable, shownIn, type Board } from './board';
import { answersOf } from './form';
import type { Entry } from './kept';
import { Listing } from './Listing';
import { DELETE, say } from './words';

type Props = {
  form: Diagram;
  boards: readonly Board[];
  entries: readonly Entry[];
  onChange: (boards: readonly Board[]) => void;
  onOpen: (id: string) => void;
  children: ReactNode;
};
export function BoardMaker({ form, boards, entries, onChange, onOpen, children }: Props) {
  const [chosen, setChosen] = useState('');
  const board = boards.find(({ id }) => id === chosen) ?? boards[0] ?? newBoard(form);
  const change = (next: Partial<Board>): void =>
    onChange(boards.map((one) => (one === board ? { ...one, ...next } : one)));
  const columns = shownIn(board, form);
  const all = columnsFor(form);
  const left = all.filter(({ id }) => !columns.some((one) => one.id === id));
  const parts = pickable(form);
  const only = parts.find(({ id }) => id === board.only?.part);
  return (
    <>
      <div className="row">
        {children}
        <Select
          aria-label={say('Board', '一覧')}
          value={board.id}
          onChange={(event) => setChosen(event.currentTarget.value)}
        >
          {boards.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Select>
        <Button
          onClick={() => {
            const next = newBoard(
              form,
              say(`Board ${boards.length + 1}`, `一覧 ${boards.length + 1}`),
            );
            onChange([...boards, next]);
            setChosen(next.id);
          }}
        >
          {say('New board', '一覧を足す')}
        </Button>
        {boards.length > 1 && (
          <Button onClick={() => onChange(boards.filter((one) => one !== board))}>{DELETE}</Button>
        )}
      </div>
      <div className="board">
        <div className="stack">
          <FormField label={say('Name', '一覧の名前')}>
            {(control) => (
              <TextField
                {...control}
                value={board.name}
                onChange={(event) => change({ name: event.currentTarget.value })}
              />
            )}
          </FormField>
          <div className="stack" role="group" aria-label={say('Columns', '出す項目')}>
            <span className="soft">{say('Columns, in order', '出す項目と順番')}</span>
            <SortableList
              label={say('Columns', '出す項目')}
              items={columns}
              onOrder={(items) => change({ columns: items.map(({ id }) => id) })}
              actions={({ id, title }) => (
                <Button
                  aria-label={say(`Leave out ${title}`, `${title}を外す`)}
                  onClick={() => change({ columns: board.columns.filter((one) => one !== id) })}
                >
                  ×
                </Button>
              )}
            />
            {left.length > 0 && (
              <Select
                aria-label={say('Add a column', '項目を足す')}
                value=""
                onChange={(event) =>
                  change({ columns: [...columns.map(({ id }) => id), event.currentTarget.value] })
                }
              >
                <option value="">{say('Add a column…', '項目を足す…')}</option>
                {left.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <FormField label={say('Sorted by', '並べ替え')}>
            {(control) => (
              <Select
                {...control}
                value={board.sort.by}
                onChange={(event) =>
                  change({ sort: { ...board.sort, by: event.currentTarget.value } })
                }
              >
                {all.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <Choice
            type="checkbox"
            checked={board.sort.isDown}
            onChange={(isDown: boolean) => change({ sort: { ...board.sort, isDown } })}
          >
            {say('The largest or the last first', '大きい順・新しい順')}
          </Choice>
          <FormField
            label={say('Only those with an answer to', '絞り込み')}
            {...(parts.length === 0 && {
              hint: say(
                'It needs a part to choose from in the form.',
                'フォームに、選んでもらう項目があると使えます。',
              ),
            })}
          >
            {(control) => (
              <Select
                {...control}
                disabled={parts.length === 0}
                value={only?.id ?? ''}
                onChange={(event) => {
                  const part = parts.find(({ id }) => id === event.currentTarget.value);
                  const [is = ''] = part === undefined ? [] : answersOf(part);
                  change({ only: part && { part: part.id, is } });
                }}
              >
                <option value="">{say('All of them', '全部出す')}</option>
                {parts.map(({ id, text }) => (
                  <option key={id} value={id}>
                    {text}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          {only !== undefined && (
            <FormField label={say('The answer', 'この答えのもの')}>
              {(control) => (
                <Select
                  {...control}
                  value={board.only?.is}
                  onChange={(event) =>
                    change({ only: { part: only.id, is: event.currentTarget.value } })
                  }
                >
                  {answersOf(only).map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </Select>
              )}
            </FormField>
          )}
          <Choice
            type="checkbox"
            checked={board.sums === true}
            onChange={(sums: boolean) => change({ sums })}
          >
            {say('Sums below numbers', '数の合計を出す')}
          </Choice>
        </div>
        <div className="stack">
          <span className="soft">
            {say(
              `${entriesOn(board, form, entries).length} of ${entries.length} entries`,
              `${entries.length} 件のうち ${entriesOn(board, form, entries).length} 件`,
            )}
          </span>
          <Listing board={board} form={form} entries={entries} onOpen={onOpen} />
        </div>
      </div>
    </>
  );
}
