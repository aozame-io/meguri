/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** Where a board is put together. It is the board itself, as large as it is used, with a bar on each part to move, set and delete it. */
import {
  LayoutIcon,
  PlusIcon,
  RedoIcon,
  ResetIcon,
  SettingsIcon,
  TrashIcon,
  UndoIcon,
} from '@najimu/icons/preact';
import {
  Button,
  dragItem,
  DragArea,
  DragHandle,
  dragList,
  Empty,
  moveItems,
  Notice,
  ToolButton,
  useToast,
} from '@najimu/ui/preact';
import { FormFields, type Diagram, type FormField, type WorkflowProblem } from 'meguri/preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

import { rulesOfBoard } from './boardRules';
import { changed } from './changed';
import { boardOf, BUTTON, COLUMNS, fieldOf, partsOf, titleOf } from './form';
import type { MoreProps } from './more';
import { useNarrow } from './narrow';
import type { PartProps } from './part';
import { Adding, Editing } from './partPanel';
import type { Made, PartChange } from './partSettings';
import { PartView } from './partView';
import { useSteps } from './steps';
import { WidthEdge } from './widthEdge';
import { DELETE, say } from './words';

const ADD = say('Add a part', 'パーツを追加');
const UNDO = say('Undo', '元に戻す');
const REDO = say('Redo', 'やり直す');
const CLEAR = say('Clear the board', '全部消す');
type Props = Pick<PartProps, 'tables' | 'library' | 'go' | 'user' | 'kept'> &
  Made & {
    diagram: Diagram;
    onChange: (diagram: Diagram) => void;
    /** The bar on top, with what can be done here: buttons, and what comes into the menu. */
    renderHead: (tools: ComponentChildren, items: MoreProps['items']) => ComponentChildren;
  };
export function BoardEditor({ diagram, onChange, renderHead, ...known }: Props) {
  const { library, user, kept } = known;
  const isNarrow = useNarrow();
  const toast = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [chosen, setChosen] = useState<string>();
  const parts = partsOf(diagram);
  // A new part comes last, which may be out of sight
  const [added, setAdded] = useState<string>();
  const sheetRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (added !== undefined)
      sheetRef.current
        ?.querySelector(`[data-drag-item="${added}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [added]);
  const { step, undo, redo } = useSteps(diagram, onChange);
  const place = (next: readonly FormField[], about?: string): void => step(boardOf(next), about);
  const change = (id: string, next: PartChange): void =>
    place(
      parts.map((part) => (part.id === id ? changed(part, next) : part)),
      `${id} ${Object.keys(next).join(' ')} ${Object.keys(next.data ?? {}).join(' ')}`,
    );
  const problemsIn = (all: readonly FormField[]): readonly WorkflowProblem[] =>
    rulesOfBoard(library.sources, kept.flows).check?.({ steps: all, lines: [] }) ?? [];
  const problems = problemsIn(parts);
  const titles = parts.flatMap((part) => fieldOf(part)?.title ?? []);
  const open = parts.find(({ id }) => id === chosen);
  // The one that stands out, as on the board itself
  const first = parts.find(({ kind }) => kind === BUTTON)?.id;
  const remove = (part: FormField): void => {
    place(parts.filter((one) => one !== part));
    if (chosen === part.id) setChosen(undefined);
    toast(
      say(
        `“${part.text}” is deleted. “Undo” brings it back.`,
        `「${part.text}」を削除しました。「元に戻す」で戻せます。`,
      ),
    );
  };
  const tools = (
    <>
      <ToolButton icon={<UndoIcon />} label={UNDO} disabled={undo === undefined} onClick={undo} />
      <ToolButton icon={<RedoIcon />} label={REDO} disabled={redo === undefined} onClick={redo} />
      <Button onClick={() => setIsAdding(true)}>
        <PlusIcon />
        {ADD}
      </Button>
    </>
  );
  const clear = {
    title: CLEAR,
    icon: <ResetIcon />,
    onClick() {
      setChosen(undefined);
      place([]);
    },
  };
  return (
    <div className="editing">
      {renderHead(isNarrow ? null : tools, parts.length === 0 ? [] : [clear])}
      {isNarrow ? <div className="tools">{tools}</div> : null}
      <div className="desk">
        <div ref={sheetRef} className="sheet">
          {parts.length === 0 ? (
            <Empty
              title={say('There is nothing on it yet', 'まだ何もありません')}
              icon={<LayoutIcon />}
            >
              {say(`Begin with “${ADD}”.`, `「${ADD}」から始めてください。`)}
            </Empty>
          ) : (
            <DragArea look="line" onMove={(move) => place(moveItems(parts, move))}>
              <FormFields
                form={{ columns: COLUMNS, fields: parts }}
                marks={{
                  list: dragList('board', say('The board', 'ボード')),
                  field: ({ id, text }) => dragItem(id, { title: text }),
                }}
              >
                {(part) => {
                  const own = problems.filter(({ on }) => on === part.id);
                  return (
                    <div className={part.id === chosen ? 'piece chosen' : 'piece'}>
                      <div className="grip">
                        <DragHandle title={part.text} />
                        <span className="called">{titleOf(part.kind)}</span>
                        <ToolButton
                          icon={<SettingsIcon />}
                          label={say(`Settings: ${part.text}`, `「${part.text}」の設定`)}
                          pressed={part.id === chosen}
                          onClick={() => setChosen(part.id === chosen ? undefined : part.id)}
                        />
                        <ToolButton
                          icon={<TrashIcon />}
                          label={`${DELETE}: ${part.text}`}
                          onClick={() => remove(part)}
                        />
                      </div>
                      <PartView
                        library={library}
                        kept={kept}
                        user={user}
                        part={part}
                        isFirst={part.id === first}
                      />
                      {own.map(({ text }) => (
                        <Notice key={text} tone="warning">
                          {text}
                        </Notice>
                      ))}
                      {!isNarrow && (
                        <WidthEdge
                          title={part.text}
                          span={part.span}
                          onSpan={(span) => change(part.id, { span })}
                        />
                      )}
                    </div>
                  );
                }}
              </FormFields>
            </DragArea>
          )}
        </div>
        {open !== undefined && (
          <Editing
            key={open.id}
            {...known}
            titles={titles}
            part={open}
            isNarrow={isNarrow}
            change={(next) => change(open.id, next)}
            onDelete={() => remove(open)}
            onClose={() => setChosen(undefined)}
          />
        )}
      </div>
      {isAdding ? (
        <Adding
          {...known}
          titles={titles}
          parts={parts}
          isNarrow={isNarrow}
          problemsIn={(part) =>
            problemsIn([...parts, part]).flatMap(({ on, text }) => (on === part.id ? [text] : []))
          }
          onAdd={(part) => {
            place([...parts, part]);
            setAdded(part.id);
            setIsAdding(false);
          }}
          onClose={() => setIsAdding(false)}
        />
      ) : null}
    </div>
  );
}
