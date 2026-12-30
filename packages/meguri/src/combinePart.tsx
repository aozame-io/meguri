/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { type Combine, COMBINES } from '@meguri-dev/core/internal';

import { PencilIcon } from '#icons';
import { useState } from '#jsx';
import { Button, Muted, ToolButton } from '#najimu-ui';

import { Fold } from './fold';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** A square at the upper left with a round form before it, and of them what is left. */
const DRAWINGS: Readonly<Record<Combine, { filled: string; left?: string }>> = {
  unite: { filled: 'M2 2h8v4a4 4 0 1 1-4 4H2Z' },
  subtract: { filled: 'M2 2h8v4a4 4 0 0 0-4 4H2Z', left: 'M10 6a4 4 0 1 1-4 4' },
  intersect: { filled: 'M10 6v4H6a4 4 0 0 1 4-4Z', left: 'M10 6V2H2v8h4M10 6a4 4 0 1 1-4 4' },
  exclude: { filled: 'M2 2h8v4a4 4 0 0 0-4 4H2ZM10 6a4 4 0 1 1-4 4h4Z' },
};

/** Makes one shape of several chosen ones, and changes how it was made. */
export function CombinePart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const [isEmpty, setIsEmpty] = useState(false);
  const made = commands.madeBy();
  if (made === undefined && !commands.canCombine()) return null;
  const title = made === undefined ? words.combine : words.madeOf;
  const isBuilding = editor.state().tool === 'builder';
  const isShown = commands.pieced() !== undefined;
  return (
    <section className={s['part']} aria-label={title}>
      <Fold isNear editor={editor} title={title} isSet={made !== undefined}>
        <div className={s['tools']}>
          {COMBINES.map((how) => (
            <ToolButton
              key={how}
              icon={
                <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true">
                  <path d={DRAWINGS[how].filled} fill="currentColor" />
                  <path d={DRAWINGS[how].left ?? ''} fill="none" stroke="currentColor" />
                </svg>
              }
              label={words.combines[how]}
              pressed={made === undefined ? undefined : made === how}
              onClick={() =>
                setIsEmpty(!(made === undefined ? commands.combine(how) : commands.remake(how)))
              }
            />
          ))}
          {made === undefined ? null : (
            <ToolButton
              icon={<PencilIcon />}
              label={words.editPieces}
              pressed={isShown}
              onClick={() => {
                if (isShown) commands.endPieces();
                else commands.showPieces();
              }}
            />
          )}
        </div>
        <div className={s['tools']}>
          {made === undefined ? (
            <>
              <Button size="s" onClick={() => commands.divideForms()}>
                {words.divideForms}
              </Button>
              <Button
                size="s"
                aria-pressed={isBuilding}
                onClick={() => editor.set({ tool: isBuilding ? 'select' : 'builder' })}
              >
                {words.buildForms}
              </Button>
            </>
          ) : (
            <Button size="s" onClick={() => commands.takeApart()}>
              {words.takeApart}
            </Button>
          )}
        </div>
        {isBuilding ? <Muted>{words.buildHow}</Muted> : null}
        <div role="status">{isEmpty ? <Muted>{words.nothingLeft}</Muted> : null}</div>
      </Fold>
    </section>
  );
}
