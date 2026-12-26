/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { isForm } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Button, SearchField, Tool } from '#najimu-ui';

import { cx } from './cx';
import { valueOf, type FieldEvent } from './events';
import { OFFERED, shapesFor } from './offered';
import { ShapeIcon } from './shapeIcon';
import type { DiagramWords } from './words';

import palette from './palette.module.css';
import s from './panel.module.css';

let forms: readonly string[] | undefined;
/** Looked for when the list is opened first: each is made for that. */
const allForms = (): readonly string[] =>
  (forms ??= OFFERED.flatMap(([, shapes]) => shapes).filter(isForm));

/** Gives the chosen shapes another form, from the list of shapes without what holds others. */
export function KindPart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState('');
  if (!commands.canReform()) return null;
  const every = open ? allForms() : [];
  const found = wanted.trim() === '' ? every : shapesFor(wanted, words).filter(isForm);
  return (
    <section className={s['part']} aria-label={words.form}>
      <Button
        aria-expanded={open}
        onClick={() => {
          setWanted('');
          setOpen(!open);
        }}
      >
        {words.changeForm}
      </Button>
      {open ? (
        <>
          <SearchField
            aria-label={words.findForm}
            placeholder={words.findShape}
            onInput={(event: FieldEvent) => setWanted(valueOf(event))}
          />
          <div className={cx(palette['palette'], palette['forms'])}>
            {found.map((shape) => {
              const name = words.shapeNames[shape] ?? shape;
              return (
                <Tool
                  key={shape}
                  className={palette['shape']}
                  title={name}
                  aria-label={name}
                  onClick={() => commands.reform(shape)}
                >
                  <ShapeIcon shape={shape} />
                </Tool>
              );
            })}
          </div>
          <p className={palette['nothing']} role="status">
            {found.length === 0 ? words.noShape : ''}
          </p>
        </>
      ) : null}
    </section>
  );
}
