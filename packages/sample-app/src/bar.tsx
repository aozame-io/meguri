/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import {
  EllipsisIcon,
  ExpandIcon,
  RedoIcon,
  ResetIcon,
  TrashIcon,
  UndoIcon,
} from '@najimu/icons/preact';
import {
  Button,
  ConfirmDialog,
  Menu,
  MenuItem,
  ToolButton,
  ToolSeparator,
} from '@najimu/ui/preact';
import type { Canvas } from 'meguri/preact';
import { useId } from 'preact/hooks';

import { DELETE, say } from './words';

type Props = {
  canvas: Canvas;
  /** What `onReset` does, for its button. */
  reset: string;
  onReset: () => void;
};
/** What goes for the whole drawing. */
export function Bar({ canvas: { undo, redo, canUndo, canRedo, fit }, reset, onReset }: Props) {
  const dialog = useId();
  return (
    <div className="bar">
      <ToolButton
        icon={<UndoIcon />}
        label={say('Undo', '元に戻す')}
        disabled={!canUndo}
        onClick={undo}
      />
      <ToolButton
        icon={<RedoIcon />}
        label={say('Redo', 'やり直す')}
        disabled={!canRedo}
        onClick={redo}
      />
      <ToolSeparator />
      <ToolButton icon={<ExpandIcon />} label={say('See all', '全体を見る')} onClick={fit} />
      <div className="end">
        <Menu
          label={say('More for the drawing', '図のその他の操作')}
          icon={<EllipsisIcon />}
          align="end"
        >
          <MenuItem title={reset} icon={<ResetIcon />} tone="danger" opens={dialog} />
        </Menu>
      </div>
      <ConfirmDialog
        id={dialog}
        title={say(`${reset}?`, `${reset}？`)}
        description={say(
          'What was changed here cannot be brought back.',
          'ここで変えた内容は元に戻せません。',
        )}
        confirmLabel={reset}
        tone="danger"
        onConfirm={onReset}
      />
    </div>
  );
}

/** What is still wrong. A press leads to it. */
export function Problems({ canvas: { problems, choose } }: { canvas: Canvas }) {
  return problems.length === 0 ? null : (
    <ul className="problems" aria-label={say('Still to do', '直すところ')}>
      {problems.map(({ text, on }) => (
        <li key={`${on ?? ''} ${text}`}>
          {on === undefined ? (
            text
          ) : (
            <Button quiet onClick={() => choose(on)}>
              {text}
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Takes away what is chosen. It can be undone, so nobody is asked. */
export function Taking({ onTake }: { onTake: () => void }) {
  return (
    <div className="does">
      <Menu
        label={say('More for what is chosen', '選んだもののその他の操作')}
        icon={<EllipsisIcon />}
        align="end"
      >
        <MenuItem title={DELETE} icon={<TrashIcon />} tone="danger" onClick={onTake} />
      </Menu>
    </div>
  );
}
