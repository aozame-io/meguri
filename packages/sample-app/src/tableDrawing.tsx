/** @jsxRuntime automatic */
/** @jsxImportSource preact */
/** The tables as an ER diagram, to look at. Only where they stand is changed there: what they are is changed in the list. */
import { ExpandIcon, RedoIcon, UndoIcon } from '@najimu/icons/preact';
import { Muted, ToolButton } from '@najimu/ui/preact';
import { DiagramCanvas, useCanvas } from 'meguri/preact';

import { placedAs, shownOf } from './drawnTables';
import type { PartProps } from './part';
import { CANVAS_WORDS, say } from './words';

const HELP = say(
  'Enter chooses the first table, Tab the next one. The arrow keys move it. Escape lets go of it.',
  'Enter で最初のテーブル、Tab で次のテーブルを選びます。矢印キーで動かします。Escape で選択を外します。',
);

export function TableDrawing({ kept }: Pick<PartProps, 'kept'>) {
  const canvas = useCanvas();
  const { draft: database = kept.database, changeDraft } = kept;
  return (
    <div className="maker">
      <div className="stage">
        <div className="bar">
          <ToolButton
            icon={<UndoIcon />}
            label={say('Undo', '元に戻す')}
            disabled={!canvas.canUndo}
            onClick={canvas.undo}
          />
          <ToolButton
            icon={<RedoIcon />}
            label={say('Redo', 'やり直す')}
            disabled={!canvas.canRedo}
            onClick={canvas.redo}
          />
          <ToolButton
            icon={<ExpandIcon />}
            label={say('Show all of it', '全体を表示')}
            onClick={canvas.fit}
          />
          <Muted>
            {say(
              'Tables and lines can be moved. What is in a table is changed under “Tables”.',
              'テーブルと線の位置を動かせます。中身は「テーブル」で変えます。',
            )}
          </Muted>
        </div>
        <div className="room">
          <DiagramCanvas
            label={say('The ER diagram of the database', 'DB の ER 図')}
            words={{ ...CANVAS_WORDS, help: HELP }}
            canvas={canvas}
            diagram={shownOf(database)}
            onChange={(shown) => changeDraft(placedAs(database, shown))}
            movesOnly
          />
        </div>
      </div>
    </div>
  );
}
