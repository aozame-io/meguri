/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The boards: a list, and each to be used or to be put together. */
import { CopyIcon, PencilIcon, TagIcon } from '@najimu/icons/preact';
import { Button, Card, Empty, Heading, InlineEdit, Muted, Stack } from '@najimu/ui/preact';
import { formOf } from 'meguri/preact';
import { useState } from 'preact/hooks';

import { KIND_NAME } from './appTables';
import { BoardEditor } from './boardEditor';
import { BoardKind } from './boardKind';
import { fieldsOn } from './form';
import { Listing } from './listing';
import { copyOf, newBoard, newFlow, newTable } from './make';
import { More, type MoreProps } from './more';
import { NewMenu } from './newMenu';
import { Opened } from './opened';
import { Head, type PartProps } from './part';
import { Record } from './record';
import { linkTo } from './route';
import type { Seen } from './rowsPart';
import { fromTemplate, TEMPLATES } from './templates';
import { EDIT, NAME, PLACE_NAMES, say } from './words';

/** The rows that were opened, one from the other. */
const seenIn = (more: readonly string[] = []): Seen[] =>
  more.flatMap((board, i) => {
    const [table, row] = more.slice(i + 1);
    return i % 3 === 0 && table !== undefined && row !== undefined ? [{ board, table, row }] : [];
  });

const SORT = say('Say its kind', '種類を決める');

export function Boards(props: PartProps) {
  const { user, kept, tables, library, route, go } = props;
  const { id: open = '', view, more } = route;
  const board = kept.boards[open];
  const list = linkTo({ part: 'board' });
  /** The board whose kind is asked for. */
  const [sorted, setSorted] = useState<string>();
  const asking =
    sorted === undefined ? null : (
      <BoardKind kept={kept} id={sorted} onClose={() => setSorted(undefined)} />
    );
  const renderMore = (id: string, items: MoreProps['items'] = []) => {
    const one = kept.boards[id];
    return one === undefined ? null : (
      <More
        name={one.name}
        items={[
          ...(id === open
            ? []
            : [
                {
                  title: EDIT,
                  icon: <PencilIcon />,
                  href: linkTo({ part: 'board', id, view: 'edit' }),
                },
              ]),
          {
            title: say('Make a copy', '複製'),
            icon: <CopyIcon />,
            onClick: () => go({ part: 'board', id: copyOf(kept, one), view: 'edit' }),
          },
          { title: SORT, icon: <TagIcon />, onClick: () => setSorted(id) },
          ...items,
        ]}
        removal={{
          says: say(
            'What was saved from it stays in the DB.',
            'このボードから DB に保存したデータは残ります。',
          ),
          onRemove() {
            go({ part: 'board' });
            kept.changeBoard(id);
          },
        }}
      />
    );
  };
  if (board === undefined)
    return (
      <>
        <Head title={PLACE_NAMES.board}>
          <NewMenu {...props} />
        </Head>
        <Listing
          label={PLACE_NAMES.board}
          heads={[KIND_NAME]}
          items={Object.entries(kept.boards).map(([id, one]) => ({
            id,
            name: one.name,
            href: linkTo({ part: 'board', id }),
            says: [one.kind ?? ''],
          }))}
          none={say('There is no board yet.', 'まだボードがありません。')}
          renderMore={renderMore}
        />
        {asking}
      </>
    );
  const own = linkTo({ part: 'board', id: open });
  const isEmpty = formOf(board.form).fields.length === 0;
  const begin = async (template: (typeof TEMPLATES)[number]): Promise<void> => {
    await fromTemplate(kept, tables, { board: open, template });
    go({ part: 'board', id: open });
  };
  const templates = (
    <Card>
      <Stack gap="m">
        <Heading level={2}>{say('Begin with a template', 'テンプレートから始める')}</Heading>
        <Muted>
          {say(
            'The board, its flow and its table are made at once, and can be used and changed.',
            'ボード、フロー、テーブルがまとめてでき、すぐ使えます。あとから自由に変えられます。',
          )}
        </Muted>
        <Stack row gap="s">
          {TEMPLATES.map((template) => (
            <Button key={template.name} onClick={() => void begin(template)}>
              {template.name}
            </Button>
          ))}
        </Stack>
      </Stack>
    </Card>
  );
  if (view === 'edit')
    return (
      <>
        {isEmpty ? templates : null}
        {asking}
        <BoardEditor
          renderHead={(tools, items) => (
            <Head
              back={list}
              title={
                <InlineEdit
                  label={NAME}
                  value={board.name}
                  onSave={(name) => {
                    if (name.trim() !== '') kept.changeBoard(open, { ...board, name: name.trim() });
                  }}
                />
              }
            >
              {tools}
              <Button tone="primary" onClick={() => go({ part: 'board', id: open })}>
                {say('Done', '編集を終わる')}
              </Button>
              {renderMore(open, items)}
            </Head>
          )}
          diagram={board.form}
          tables={tables}
          kept={kept}
          user={user}
          library={library}
          onFlow={(isSaving) =>
            newFlow(
              kept,
              board.name,
              isSaving ? newTable(kept, tables, board.name, fieldsOn(board)) : undefined,
            )
          }
          onBoard={(table) => newBoard(kept, table.title, table.fields, null)}
          onTable={(title) => newTable(kept, tables, title)}
          go={go}
          onChange={(form) => kept.changeBoard(open, { ...board, form })}
        />
      </>
    );
  const seen = view === 'row' ? seenIn(more) : [];
  const last = seen.at(-1);
  const linkOf = (all: readonly Seen[]): string =>
    all.length === 0
      ? own
      : linkTo({
          part: 'board',
          id: open,
          view: 'row',
          more: all.flatMap((one) => [one.board, one.table, one.row]),
        });
  const hrefFor = (next: Seen): string => linkOf([...seen, next]);
  return (
    <>
      {last !== undefined && (
        <Record {...props} seen={last} hrefFor={hrefFor} back={linkOf(seen.slice(0, -1))} />
      )}
      {/* What was filled in stays while a row is open */}
      <div className="page" hidden={last !== undefined}>
        {last === undefined && (
          <Head back={list} title={board.name}>
            <Button onClick={() => go({ part: 'board', id: open, view: 'edit' })}>
              <PencilIcon />
              {EDIT}
            </Button>
          </Head>
        )}
        {isEmpty ? (
          <>
            {templates}
            <Empty title={say('There is nothing on it yet', 'まだ何もありません')}>
              {say('Put something there under “Edit”.', '「編集」で項目やボタンを置いてください。')}
            </Empty>
          </>
        ) : (
          <Opened
            id={open}
            board={board}
            user={user}
            kept={kept}
            tables={tables}
            library={library}
            hrefFor={hrefFor}
          />
        )}
      </div>
    </>
  );
}
