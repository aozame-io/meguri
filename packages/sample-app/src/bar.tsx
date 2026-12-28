/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import {
  EllipsisIcon,
  ExpandIcon,
  PanelLeftIcon,
  RedoIcon,
  ResetIcon,
  SlidersIcon,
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
  /** Which of the panes beside the drawing are open. */
  hasParts: boolean;
  hasSettings: boolean;
  onParts: () => void;
  onSettings: () => void;
};
/** What goes for the whole drawing. What is wrong with it is said here when the settings, which say it too, are closed. */
export function Bar(props: Props) {
  const { canvas, reset, onReset, hasParts, hasSettings, onParts, onSettings } = props;
  const { undo, redo, canUndo, canRedo, fit, problems, chosen, remove } = canvas;
  const dialog = useId();
  return (
    <div className="bar">
      <ToolButton
        icon={<PanelLeftIcon />}
        label={say('Parts', 'パーツの一覧')}
        pressed={hasParts}
        onClick={onParts}
      />
      <ToolSeparator />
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
      {chosen !== undefined && !hasSettings && <Taking onTake={remove} />}
      {problems.length > 0 && !hasSettings && (
        <Button quiet onClick={onSettings}>
          {say(`To do: ${problems.length}`, `直すところ ${problems.length}`)}
        </Button>
      )}
      <div className="end">
        <Menu
          label={say('More for the drawing', '図のその他の操作')}
          icon={<EllipsisIcon />}
          align="end"
        >
          <MenuItem title={reset} icon={<ResetIcon />} tone="danger" opens={dialog} />
        </Menu>
        <ToolButton
          icon={<SlidersIcon />}
          label={say('Settings', '設定')}
          pressed={hasSettings}
          onClick={onSettings}
        />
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

/** Takes away what is chosen. It stands where it is seen, and as it can be undone, nobody is asked. */
export function Taking({ onTake }: { onTake: () => void }) {
  return (
    <Button tone="danger" onClick={onTake}>
      <TrashIcon />
      {DELETE}
    </Button>
  );
}
