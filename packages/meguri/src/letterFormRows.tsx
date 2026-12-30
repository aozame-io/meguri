/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { TextLook } from '@meguri-dev/core';
import { soundAxes, soundForms } from '@meguri-dev/core/internal';

import { Choice } from '#najimu-ui';

import { ChooseRow, TextRow } from './fields';
import { Fold } from './fold';
import type { SomeProps } from './formatParts';
import { LETTER_FORMS, WEIGHTS } from './letterWords';

type RowsProps = Pick<SomeProps, 'editor' | 'words'> & {
  look: TextLook;
  set: (change: Partial<TextLook>, group?: string) => void;
};
const isNamed = (name: string): boolean => LETTER_FORMS.some((one) => one === name);

export function WeightRow({ words, look, set }: Omit<RowsProps, 'editor'>) {
  const now = look.bold ? 700 : (look.weight ?? 400);
  const options = [...new Set([...WEIGHTS, now])]
    .toSorted((a, b) => a - b)
    .map((weight): [string, string] => [
      String(weight),
      Object.entries(words.letterWeights).find(([name]) => name === String(weight))?.[1] ??
        String(weight),
    ]);
  return (
    <ChooseRow
      label={words.letterWeight}
      value={String(now)}
      options={options}
      onChange={(name) => {
        const to = Number(name);
        set({ bold: to === 700, weight: to === 700 || to === 400 ? undefined : to });
      }}
    />
  );
}
/** What a font can do beyond its usual letters. */
export function LetterFormRows({ editor, words, look, set }: RowsProps) {
  const all = look.letterForms?.split(' ') ?? [];
  const give = (names: readonly string[], group?: string): void => {
    const letterForms = soundForms(names.join(' '));
    set({ letterForms: letterForms === '' ? undefined : letterForms }, group);
  };
  return (
    <Fold
      editor={editor}
      title={words.letterForms}
      isSet={look.letterForms !== undefined || look.axes !== undefined}
      level={4}
    >
      {LETTER_FORMS.map((name) => (
        <Choice
          key={name}
          type="checkbox"
          checked={all.includes(name)}
          onChange={(on: boolean) => give(on ? [...all, name] : all.filter((one) => one !== name))}
        >
          {words.formNames[name]}
        </Choice>
      ))}
      <TextRow
        label={words.moreForms}
        value={all.filter((name) => !isNamed(name)).join(' ')}
        mayBeEmpty
        onChange={(more) => give([...all.filter(isNamed), more], 'letterForms')}
      />
      <TextRow
        label={words.fontAxes}
        value={look.axes ?? ''}
        mayBeEmpty
        onChange={(asked) => {
          const axes = soundAxes(asked);
          set({ axes: axes === '' ? undefined : axes }, 'axes');
        }}
      />
    </Fold>
  );
}
