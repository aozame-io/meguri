/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';
import { DATA_TABLE, stampOf } from '@meguri-dev/core/internal';

import { PlusIcon } from '#icons';
import { Button, Muted } from '#najimu-ui';

import { dragIn } from './dragIn';
import type { ClickEvent, OnAdded, PressEvent } from './events';
import type { DiagramWords } from './words';

import s from './palette.module.css';

export type TableListProps = { stage: Stage; words: DiagramWords; onAdded: OnAdded };
/** What there is to put on the page where only the tables of a database come there. */
export function TableList({ stage, words, onAdded }: TableListProps) {
  return (
    <div className={s['tables']}>
      <Button
        tone="primary"
        onPointerDown={(event: PressEvent) =>
          dragIn(event, { stage: () => stage, what: stampOf(DATA_TABLE, ''), onAdded })
        }
        onClick={(event: ClickEvent) => {
          onAdded(event);
          stage.commands.addTable();
        }}
      >
        <PlusIcon />
        {words.addTable}
      </Button>
      <Muted>{words.addTableHint}</Muted>
    </div>
  );
}
