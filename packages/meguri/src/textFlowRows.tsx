/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { TextLook } from '@meguri-dev/core';

import { ChooseRow, NumberRow } from './fields';
import type { SomeProps } from './formatParts';

type FlowRowsProps = Pick<SomeProps, 'words'> & {
  look: TextLook;
  /** It stands in a shape, and not on a line, where there is always room. */
  isBox: boolean;
  /** Some of the letters have a line under them already. */
  hasLine: boolean;
  set: (change: Partial<TextLook>, group?: string) => void;
};
/** What the text does beyond how its letters look. */
export function FlowRows({ words, look, isBox, hasLine, set }: FlowRowsProps) {
  const { letterCases, longs, underlines } = words;
  return (
    <>
      <NumberRow
        label={words.paragraphGap}
        value={look.paragraphGap ?? 0}
        min={0}
        max={400}
        unit="px"
        onChange={(gap) => set({ paragraphGap: gap === 0 ? undefined : gap }, 'paragraphGap')}
      />
      <ChooseRow
        label={words.letterCase}
        value={look.letterCase ?? 'typed'}
        options={[
          ['typed', letterCases.typed],
          ['upper', letterCases.upper],
          ['lower', letterCases.lower],
          ['title', letterCases.title],
        ]}
        onChange={(to) => set({ letterCase: to === 'typed' ? undefined : to })}
      />
      <ChooseRow
        label={words.underlineAs}
        value={look.underlineAs ?? 'plain'}
        options={[
          ['plain', underlines.plain],
          ['double', underlines.double],
          ['dotted', underlines.dotted],
          ['dashed', underlines.dashed],
          ['wavy', underlines.wavy],
        ]}
        onChange={(to) =>
          set(
            to === 'plain'
              ? { underlineAs: undefined }
              : { underlineAs: to, ...(hasLine ? {} : { underline: true }) },
          )
        }
      />
      {isBox ? (
        <ChooseRow
          label={words.long}
          value={look.long ?? 'over'}
          options={[
            ['over', longs.over],
            ['shrink', longs.shrink],
            ['cut', longs.cut],
          ]}
          onChange={(to) => set({ long: to === 'over' ? undefined : to, maxLines: undefined })}
        />
      ) : null}
      {isBox && look.long === 'cut' ? (
        <NumberRow
          label={words.maxLines}
          value={look.maxLines ?? 0}
          min={0}
          max={1000}
          onChange={(lines) => set({ maxLines: lines === 0 ? undefined : lines }, 'maxLines')}
        />
      ) : null}
    </>
  );
}
