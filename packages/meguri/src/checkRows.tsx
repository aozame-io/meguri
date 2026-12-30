/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  type Check,
  type Compared,
  type Styles,
  type Worth,
  sure,
  StyleId,
} from '@meguri-dev/core';
import { CHECKS } from '@meguri-dev/core/internal';
import { termOfCheck, valuedIn, worthOf } from '@meguri-dev/core/later';

import { Muted } from '#najimu-ui';

import { ChooseRow, ColorRow, NumberRow, TextRow } from './fields';
import { TermRow } from './termRow';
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

/** In the place of the id of a style: a whole condition. */
const TERM = '= ';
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
  const compared = check === undefined || 'term' in check ? undefined : check;
  const now = all.find(({ id }) => id === compared?.style);
  if (all.length === 0) return <Muted>{words.checkNeeds}</Muted>;
  const worth = compared && worthOf(styles, compared.style);
  const begin = (id: StyleId): Compared | undefined => {
    const than = worthOf(styles, id);
    return than === undefined ? undefined : { style: id, how: 'is', than };
  };
  return (
    <>
      <ChooseRow
        label={words.check}
        value={check !== undefined && 'term' in check ? TERM : (now?.id ?? '')}
        options={[
          ['', words.noCheck],
          ...all.map(({ id, name }) => [id, name] as const),
          [TERM, words.termCheck],
        ]}
        onChange={(style) => {
          const first = compared ?? begin(all[0]?.id ?? sure(StyleId, ''));
          if (style !== TERM) onChange(begin(sure(StyleId, style)));
          else if (first !== undefined) onChange({ term: termOfCheck(first) });
        }}
      />
      {check !== undefined && 'term' in check ? (
        <TermRow
          styles={styles}
          words={words}
          term={check.term}
          kind="boolean"
          onChange={(term) => onChange({ term }, 'check')}
        />
      ) : null}
      {compared === undefined || now === undefined ? null : (
        <>
          <ChooseRow
            label={words.checkHow}
            value={compared.how}
            options={CHECKS.filter(
              (how) => how === 'is' || how === 'isNot' || typeof worth === 'number',
            ).map((how) => [how, words.checks[how]] as const)}
            onChange={(how) => onChange({ ...compared, how })}
          />
          <WorthRow
            styles={styles}
            words={words}
            label={words.checkThan}
            style={compared.style}
            value={compared.than}
            onChange={(than) => onChange({ ...compared, than }, 'check')}
          />
        </>
      )}
    </>
  );
}
