/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Styles, Worth } from '@meguri-dev/core';
import { termShown, termTyped, valuedIn, workedOut, worthOf } from '@meguri-dev/core/internal';

import { useState } from '#jsx';
import { Muted } from '#najimu-ui';

import { TextRow } from './fields';
import type { DiagramWords } from './words';

type TermProps = {
  styles: Styles;
  words: DiagramWords;
  /** With the ids of the styles. */
  term: string;
  /** What it has to be worth. */
  kind: 'string' | 'number' | 'boolean';
  onChange: (term: string) => void;
};
/** A sum or a condition, typed with the names of the styles. Only what can be worked out is kept. */
export function TermRow({ styles, words, term, kind, onChange }: TermProps) {
  const [typed, setTyped] = useState<string>();
  const all = valuedIn(styles);
  const worthNow = (one: string): Worth | undefined => {
    const worth = workedOut(one, (id) => worthOf(styles, id));
    return typeof worth === kind ? worth : undefined;
  };
  const worth = worthNow(typed ?? term);
  return (
    <>
      <TextRow
        label={words.term}
        value={termShown(term, all)}
        mayBeEmpty
        isLong
        onChange={(text) => {
          const next = termTyped(text, all);
          setTyped(next);
          if (worthNow(next) !== undefined) onChange(next);
        }}
      />
      <Muted>
        {worth === undefined ? words.termHelp[kind] : words.termNow(words.termWorth(worth))}
      </Muted>
    </>
  );
}
