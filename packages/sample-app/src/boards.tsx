/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The boards: a list, and each to be used or to be put together. */
import { Button, FormField } from '@najimu/ui/preact';
import { formOf } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { Filling } from './board';
import { BoardMaker } from './boardMaker';
import { begins, fieldsOn } from './form';
import { Listing, Making, Removing } from './listing';
import { newBoard, newFlow, newTable } from './make';
import { NameField } from './named';
import { Heading, type PartProps } from './part';
import { Record } from './record';
import type { Seen } from './rowsPart';
import { EDIT, say } from './words';

export function Boards({ kept, tables, library, open, onOpen, onEdit, isEdited }: PartProps) {
  /** It is being put together. Else it is just there. */
  const [isMaking, setIsMaking] = useState(isEdited);
  /** The rows that were opened, one from the other. */
  const [seen, setSeen] = useState<readonly Seen[]>([]);
  const last = seen.at(-1);
  const see = (next: Seen): void => setSeen((before) => [...before, next]);
  const board = kept.boards[open ?? ''];
  const show = (id: string, isNext: boolean): void => {
    setIsMaking(isNext);
    onOpen(id);
  };
  if (open !== undefined && board !== undefined && isMaking)
    return (
      <>
        <Heading name={board.name} onClose={() => onOpen()}>
          <Removing
            name={board.name}
            says={say(
              'What was saved from it stays in the DB.',
              'このボードから DB に保存したデータは残ります。',
            )}
            onRemove={() => {
              onOpen();
              kept.changeBoard(open);
            }}
          />
          <Button className="end" tone="primary" onClick={() => setIsMaking(false)}>
            {say('Done', '編集を終わる')}
          </Button>
        </Heading>
        <div className="fields">
          <FormField label={say('Name', '名前')}>
            {(control) => (
              <NameField
                {...control}
                value={board.name}
                onName={(name) => kept.changeBoard(open, { ...board, name })}
              />
            )}
          </FormField>
        </div>
        <BoardMaker
          diagram={board.form}
          tables={tables}
          flows={kept.flows}
          library={library}
          onFlow={(isSaving) =>
            newFlow(
              kept,
              board.name,
              isSaving ? newTable(kept, tables, board.name, fieldsOn(board)) : undefined,
            )
          }
          boards={kept.boards}
          onBoard={(table) => newBoard(kept, table.title, table.fields, null)}
          onTable={(title) => newTable(kept, tables, title)}
          onEdit={onEdit}
          onChange={(form) => kept.changeBoard(open, { ...board, form })}
        />
      </>
    );
  if (open !== undefined && board !== undefined)
    return (
      <>
        {last !== undefined && (
          <Record
            key={seen.length}
            seen={last}
            kept={kept}
            tables={tables}
            library={library}
            onSee={see}
            onBack={() => setSeen((before) => before.slice(0, -1))}
          />
        )}
        {/* What was filled in stays while a row is open */}
        <div className="page" hidden={last !== undefined}>
          <Heading name={board.name} onClose={() => onOpen()}>
            <Button className="end" onClick={() => setIsMaking(true)}>
              {EDIT}
            </Button>
          </Heading>
          {formOf(board.form).fields.length === 0 ? (
            <p>
              {say(
                'There is nothing on it yet. Put something there under “Edit”.',
                'まだ何もありません。「編集」で項目やボタンを置いてください。',
              )}
            </p>
          ) : (
            <Filling
              id={open}
              board={board}
              kept={kept}
              tables={tables}
              library={library}
              onSee={see}
            />
          )}
        </div>
      </>
    );
  return (
    <>
      <Making onMake={() => show(newBoard(kept), true)} />
      <Listing
        label={say('Boards', 'ボード')}
        heads={[say('Flows of its buttons', 'ボタンで流すフロー')]}
        items={Object.entries(kept.boards).map(([id, one]) => ({
          id,
          name: one.name,
          says: [
            Object.entries(kept.flows)
              .filter(([flow]) => begins(one, flow))
              .map(([, { name }]) => name)
              .join(say(', ', '、')) || say('None', 'なし'),
          ],
        }))}
        none={say('There is no board yet.', 'まだボードがありません。')}
        onOpen={(id) => show(id, false)}
      />
    </>
  );
}
