import { Button, Choice, TextField } from '@najimu/ui/react';
import type { Canvas } from 'meguri/react';
import type { ReactNode } from 'react';

import { say } from './words';

/** What goes for the whole drawing: undo, and the lines behind it. */
export function Bar({ canvas, children }: { canvas: Canvas; children?: ReactNode }) {
  const { grid, changeGrid, undo, redo, canUndo, canRedo, fit } = canvas;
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
      <Choice
        type="checkbox"
        checked={grid.shown}
        onChange={(shown: boolean) => changeGrid({ shown })}
      >
        {say('Grid', 'グリッド')}
      </Choice>
      <label className="row">
        {say('Size', '間隔')}
        <TextField
          type="number"
          min={5}
          max={100}
          step={5}
          disabled={!grid.shown}
          defaultValue={grid.size}
          onChange={(event) => {
            const size = event.currentTarget.valueAsNumber;
            if (size >= 5) changeGrid({ size });
          }}
        />
      </label>
    </div>
  );
}
