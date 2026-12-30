/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { TextLook } from '@meguri-dev/core';
import { tidy, UNDERLINE } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow } from './fields';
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
      <NumberRow
        label={words.firstIndent}
        value={look.firstIndent ?? 0}
        min={0}
        max={400}
        unit="px"
        onChange={(far) => set({ firstIndent: far === 0 ? undefined : far }, 'firstIndent')}
      />
      <Choice
        type="checkbox"
        checked={look.trimmed === true}
        onChange={(on: boolean) => set({ trimmed: on ? true : undefined })}
      >
        {words.trimText}
      </Choice>
      {isBox ? (
        <Choice
          type="checkbox"
          checked={look.evened === true}
          onChange={(on: boolean) => set({ evened: on ? true : undefined })}
        >
          {words.evenLines}
        </Choice>
      ) : null}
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
      {hasLine ? (
        <>
          <NumberRow
            label={words.underlineThick}
            value={look.underlineThick ?? tidy(look.size * UNDERLINE.thick)}
            min={0.1}
            max={100}
            step={0.5}
            unit="px"
            onChange={(underlineThick) => set({ underlineThick }, 'underlineThick')}
          />
          <NumberRow
            label={words.underlineBelow}
            value={look.underlineBelow ?? tidy(look.size * (UNDERLINE.below - UNDERLINE.thick / 2))}
            min={-400}
            max={400}
            step={0.5}
            unit="px"
            onChange={(underlineBelow) => set({ underlineBelow }, 'underlineBelow')}
          />
          <ColorRow
            words={words}
            label={words.underlineColor}
            value={look.underlineColor}
            standard={look.color}
            onChange={(underlineColor) => set({ underlineColor }, 'underlineColor')}
          />
        </>
      ) : null}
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
