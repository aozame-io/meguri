/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Editor } from '@meguri-dev/core';
import { PLAIN_FRAME, stampOf } from '@meguri-dev/core/internal';

import { Button, Heading, Muted } from '#najimu-ui';

import { FRAME_SIZES } from './frameSizes';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type NewFrameProps = { editor: Editor; commands: Commands; words: DiagramWords };

/** Screens come first here, unlike in the list of all sizes. */
const GROUPS = ['phones', 'tablets', 'computers', 'posts', 'papers'] as const;

/** While the tool for frames is taken: a press puts a screen of that size beside the others. */
export function NewFramePart({ editor, commands, words }: NewFrameProps) {
  const { tool, fixed } = editor.state();
  if (tool !== PLAIN_FRAME || fixed) return null;
  const names: Readonly<Record<string, string>> = words.sizeNames;
  const title = words.shapeNames[PLAIN_FRAME] ?? '';
  return (
    <section className={s['part']} aria-label={title}>
      <Heading level={3} className={s['title']}>
        {title}
      </Heading>
      {GROUPS.map((group) => (
        <div key={group} role="group" aria-label={words.sizeGroups[group]}>
          <Muted>{words.sizeGroups[group]}</Muted>
          <div className={s['tools']}>
            {FRAME_SIZES[group].map(([one, [width, height]]) => (
              <Button
                key={one}
                size="s"
                onClick={() => {
                  const made = stampOf(PLAIN_FRAME, names[one] ?? one);
                  const frame =
                    typeof made === 'string'
                      ? undefined
                      : made.find(({ kind }) => kind === 'shape');
                  if (frame?.kind !== 'shape') return;
                  commands.addScreen([{ ...frame, box: { ...frame.box, width, height } }]);
                  editor.set({ tool: 'select' });
                }}
              >
                {names[one] ?? one}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
