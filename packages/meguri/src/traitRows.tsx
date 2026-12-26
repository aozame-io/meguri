/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import type { TraitState } from '@meguri-dev/core/internal';

import { PlusIcon, TrashIcon } from '#icons';
import { useRef, useState } from '#jsx';
import { Muted, TextField, ToolButton } from '#najimu-ui';

import type { KeyEvent } from './events';
import { ChooseRow, TextRow } from './fields';
import { NameField } from './nameField';
import type { DiagramWords } from './words';

import s from './panel.module.css';

type TraitProps = {
  commands: Commands;
  words: DiagramWords;
  traits: readonly TraitState[];
};

/** A property without a name, as the first one is, is what the variants are called. */
const titleOf = ({ name }: TraitState, words: DiagramWords): string =>
  name === '' ? words.variant : name;

function NewTrait({ commands, words, traits }: TraitProps) {
  const [isRefused, setIsRefused] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const add = (): void => {
    const field = ref.current?.querySelector('input') ?? null;
    const name = field?.value.trim() ?? '';
    const isNew = name !== '' && traits.every((one) => titleOf(one, words) !== name);
    setIsRefused(!isNew);
    if (field === null || !isNew) return;
    field.value = '';
    commands.addTrait(name, words.firstVariant);
  };
  return (
    <>
      <div ref={ref} className={s['layer']}>
        <TextField
          aria-label={words.newTrait}
          placeholder={words.newTrait}
          invalid={isRefused}
          onInput={() => setIsRefused(false)}
          onKeyDown={(event: KeyEvent) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
        />
        <ToolButton icon={<PlusIcon />} label={words.addTrait} onClick={add} />
      </div>
      <div role="status">{isRefused ? <Muted>{words.traitRefused}</Muted> : null}</div>
    </>
  );
}

/** What the chosen variant is called; with several properties, each has a name and a value. */
export function TraitFields(props: TraitProps & { hasTwin: boolean }) {
  const { commands, words, traits, hasTwin } = props;
  const [only] = traits;
  if (only === undefined) return null;
  return (
    <>
      {traits.length === 1 ? (
        <TextRow
          label={titleOf(only, words)}
          value={only.now}
          onChange={(typed) => commands.nameVariant(typed)}
        />
      ) : (
        <ul className={s['layers']}>
          {traits.map((trait) => {
            const { at } = trait;
            const title = titleOf(trait, words);
            return (
              <li key={trait.at} className={s['layer']}>
                <NameField
                  label={words.traitName(title)}
                  name={title}
                  onChange={(typed) => commands.nameTrait(at, typed)}
                />
                <NameField
                  label={title}
                  name={trait.now}
                  onChange={(typed) => commands.nameVariant(typed, at)}
                />
                <ToolButton
                  icon={<TrashIcon />}
                  label={words.removeTrait(title)}
                  onClick={() => commands.removeTrait(at)}
                />
              </li>
            );
          })}
        </ul>
      )}
      <NewTrait commands={commands} words={words} traits={traits} />
      {hasTwin && traits.length > 1 ? <Muted>{words.hasTwin}</Muted> : null}
    </>
  );
}

/** What a copy is: one of the values for each property. */
export function TraitChoices({ commands, words, traits }: TraitProps) {
  return (
    <>
      {traits.map((trait) => (
        <ChooseRow
          key={trait.at}
          label={titleOf(trait, words)}
          value={trait.now}
          options={trait.values.map((value) => [value, value === '' ? '–' : value] as const)}
          onChange={(value) => commands.switchTrait(trait.at, value)}
        />
      ))}
    </>
  );
}
