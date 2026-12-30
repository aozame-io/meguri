/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line, Shape } from '@meguri-dev/core';
import { patched, withLine } from '@meguri-dev/core/internal';

import { Button, Heading } from '#najimu-ui';

import { NumberRow } from './fields';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

const SPOTS = ['start', 'middle', 'end'] as const;
type Point = Line['textAt'];

/** Where a text stands along its line, and how far beside it. */
function SpotRows({
  words,
  at,
  onChange,
}: Pick<PanelProps, 'words'> & { at: Point; onChange: (change: Partial<Point>) => void }) {
  return (
    <>
      <NumberRow
        label={words.textAlong}
        value={Math.round((at.x + 1) * 500) / 10}
        min={0}
        max={100}
        unit="%"
        onChange={(value) => onChange({ x: value / 50 - 1 })}
      />
      <NumberRow label={words.textBeside} value={at.y} onChange={(y) => onChange({ y })} />
    </>
  );
}

/** The texts of the only chosen line: where its own stands, and buttons that write another. */
export function LineTexts({
  editor,
  commands,
  words,
  line,
}: PanelProps & { commands: Commands; line: Line }) {
  return (
    <>
      {line.text.length === 0 ? null : (
        <SpotRows
          words={words}
          at={line.textAt}
          onChange={(change) =>
            editor.edit(
              (page) => withLine(page, [line.id], { textAt: { ...line.textAt, ...change } }),
              { group: `${line.id} text` },
            )
          }
        />
      )}
      <Heading level={4} className={s['title']}>
        {words.writeOnLine}
      </Heading>
      <div className={s['tools']}>
        {SPOTS.map((spot) => (
          <Button key={spot} size="s" onClick={() => commands.writeOnLine(line.id, spot)}>
            {words.lineSpots[spot]}
          </Button>
        ))}
      </div>
    </>
  );
}

/** The place of a further text on its line. */
export function OnLinePart({ editor, words, shape }: PanelProps & { shape: Shape }) {
  const { placed } = shape;
  if (placed === undefined) return null;
  return (
    <section className={s['part']} aria-label={words.lineText}>
      <Heading level={3} className={s['title']}>
        {words.lineText}
      </Heading>
      <SpotRows
        words={words}
        at={placed}
        onChange={(change) =>
          editor.edit(
            (page) =>
              patched(page, [shape.id], (thing) =>
                thing.kind === 'shape' ? { ...thing, placed: { ...placed, ...change } } : thing,
              ),
            { group: `${shape.id} text` },
          )
        }
      />
    </section>
  );
}
