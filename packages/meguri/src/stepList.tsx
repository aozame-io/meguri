/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage, StepKind } from '@meguri-dev/core';
import { stepStamp } from '@meguri-dev/core/internal';

import { RowButton } from '#najimu-ui';

import { dragIn } from './dragIn';
import type { ClickEvent, OnAdded, PressEvent } from './events';
import { ShapeIcon } from './shapeIcon';
import type { DiagramWords } from './words';

import s from './palette.module.css';

export type StepListProps = {
  steps: readonly StepKind[];
  stage: Stage;
  words: DiagramWords;
  onAdded: OnAdded;
};
/** The steps of the app, each to be pressed or dragged onto the page. */
export function StepList({ steps, stage, words, onAdded }: StepListProps) {
  return (
    <ul className={s['steps']} aria-label={words.steps}>
      {steps.map((kind) => (
        <li key={kind.name} className={s['own']}>
          <RowButton
            size="s"
            truncate
            className={s['own-shape']}
            title={kind.title}
            icon={
              <span className={s['step-icon']}>
                <ShapeIcon shape={kind.shape ?? 'rectangle'} />
              </span>
            }
            onPointerDown={(event: PressEvent) =>
              dragIn(event, {
                stage: () => stage,
                what: stepStamp(kind, stage.editor.measure),
                onAdded,
              })
            }
            onClick={(event: ClickEvent) => {
              stage.commands.addToMiddle(stepStamp(kind, stage.editor.measure));
              onAdded(event);
            }}
          />
        </li>
      ))}
    </ul>
  );
}
