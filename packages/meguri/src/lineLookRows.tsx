/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Line } from '@meguri-dev/core';
import { patched, soundBorder, type Border } from '@meguri-dev/core/internal';

import type { SomeProps } from './formatParts';
import { HandLineRows } from './handLineRows';
import { PaintStack } from './paintsPart';
import { pullOf, widthPull } from './pulls';

/** A gradient goes along most lines: from the top to the bottom, there is hardly anything of one. */
const ALONG = 90;

/** How a plain line between shapes is drawn, and what lies over its color. */
export function LineLookRows({
  editor,
  commands,
  words,
  ids,
  line,
}: SomeProps & { commands: Commands; line: Line }) {
  const { border = {}, stroke, sketch } = line.look;
  if (stroke === undefined || sketch !== undefined || line.body !== undefined) return null;
  const change = (made: (now: Border) => Border, group?: string): void =>
    editor.edit(
      (page) =>
        patched(page, ids, (thing) =>
          thing.kind === 'line'
            ? {
                ...thing,
                look: { ...thing.look, border: soundBorder(made(thing.look.border ?? {})) },
              }
            : thing,
        ),
      group === undefined ? {} : { group: `line ${group}` },
    );
  return (
    <>
      <HandLineRows
        words={words}
        border={border}
        set={(next, group) => change((now) => ({ ...now, ...next }), group)}
        pull={widthPull(commands, ids)}
      />
      <PaintStack
        words={words}
        title={words.linePaints}
        pull={pullOf(commands, 'line', ids)}
        paints={border.paints ?? []}
        color={stroke}
        onChange={(to, group) =>
          change((now) => {
            const before = now.paints ?? [];
            const paints = to(before);
            const [last] = paints.slice(-1);
            const isAdded = paints.length > before.length && last !== undefined;
            return {
              ...now,
              paints: isAdded ? [...paints.slice(0, -1), { angle: ALONG, ...last }] : paints,
            };
          }, group)
        }
      />
    </>
  );
}
