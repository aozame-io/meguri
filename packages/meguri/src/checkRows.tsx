/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Check, Styles, Worth } from '@meguri-dev/core';
import { CHECKS, valuedIn, worthOf } from '@meguri-dev/core/internal';

import { Muted } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow, TextRow } from './fields';
import type { DiagramWords } from './words';

type WorthProps = {
  styles: Styles;
  words: DiagramWords;
  label: string;
  /** The id of the style that it is for. */
  style: string;
  value: Worth;
  onChange: (value: Worth) => void;
};
/** A value for a style, in the field that suits its kind. */
export function WorthRow({ styles, words, label, style, value, onChange }: WorthProps) {
  if (typeof value === 'boolean')
    return (
      <ChooseRow
        label={label}
        value={value ? 'on' : 'off'}
        options={[
          ['on', words.deedOn],
          ['off', words.deedOff],
        ]}
        onChange={(to) => onChange(to === 'on')}
      />
    );
  if (typeof value === 'number')
    return <NumberRow label={label} value={value} min={0} onChange={onChange} />;
  if (styles.colors.some(({ id }) => id === style))
    return (
      <ColorRow
        label={label}
        value={value}
        words={words}
        onChange={(color) => {
          if (color !== undefined) onChange(color);
        }}
      />
    );
  return <TextRow label={label} value={value} mayBeEmpty onChange={onChange} />;
}

type CheckProps = {
  styles: Styles;
  words: DiagramWords;
  check: Check | undefined;
  /** `group`: changes with the same one are one step to go back. */
  onChange: (check: Check | undefined, group?: string) => void;
};
/** What a style has to be for something to happen. A drawing without styles says how to get one. */
export function CheckRows({ styles, words, check, onChange }: CheckProps) {
  const all = valuedIn(styles);
  const now = all.find(({ id }) => id === check?.style);
  if (all.length === 0) return <Muted>{words.checkNeeds}</Muted>;
  const worth = check && worthOf(styles, check.style);
  return (
    <>
      <ChooseRow
        label={words.check}
        value={now?.id ?? ''}
        options={[['', words.noCheck], ...all.map(({ id, name }) => [id, name] as const)]}
        onChange={(style) => {
          const than = worthOf(styles, style);
          onChange(than === undefined ? undefined : { style, how: 'is', than });
        }}
      />
      {check === undefined || now === undefined ? null : (
        <>
          <ChooseRow
            label={words.checkHow}
            value={check.how}
            options={CHECKS.filter(
              (how) => how === 'is' || how === 'isNot' || typeof worth === 'number',
            ).map((how) => [how, words.checks[how]] as const)}
            onChange={(how) => onChange({ ...check, how })}
          />
          <WorthRow
            styles={styles}
            words={words}
            label={words.checkThan}
            style={check.style}
            value={check.than}
            onChange={(than) => onChange({ ...check, than }, 'check')}
          />
        </>
      )}
    </>
  );
}
