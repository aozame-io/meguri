/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { Button, ConfirmDialog } from '@najimu/ui/preact';
import type { Canvas } from 'meguri/preact';
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

import { say } from './words';

type Props = {
  canvas: Canvas /** What `onReset` does, for its button. */;
  reset: string;
  onReset: () => void;
  children?: ComponentChildren;
};
/** What goes for the whole drawing. */
export function Bar({
  canvas: { undo, redo, canUndo, canRedo, fit },
  reset,
  onReset,
  children,
}: Props) {
  const dialog = useId();
  return (
    <div className="row">
      <Button disabled={!canUndo} onClick={undo}>
        {say('Undo', '元に戻す')}
      </Button>
      <Button disabled={!canRedo} onClick={redo}>
        {say('Redo', 'やり直す')}
      </Button>
      <Button onClick={fit}>{say('See all', '全体を見る')}</Button>
      {children}
      <Button opens={dialog}>{reset}</Button>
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
    <ul>
      {problems.map(({ text, on }) => (
        <li key={`${on ?? ''} ${text}`}>
          {on === undefined ? text : <Button onClick={() => choose(on)}>{text}</Button>}
        </li>
      ))}
    </ul>
  );
}
