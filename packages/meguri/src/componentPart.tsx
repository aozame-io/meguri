/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Button, Muted } from '#najimu-ui';

import { ChooseRow, TextRow } from './fields';
import { TraitChoices, TraitFields } from './traitRows';
import type { DiagramWords } from './words';

import s from './panel.module.css';

const TURNS = ['press', 'hover'] as const;

/**
 * What the chosen shape has to do with components: its name and its variants, with what makes a copy another one, when it is one, and when it is a copy, the
 * variant that it is and the way back.
 */
export function ComponentPart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const found = commands.component();
  if (found === undefined) return null;
  const { shape, name = words.unnamedComponent } = found;
  const variants = commands.variants();
  const all = variants?.all ?? [];
  const traits = variants?.traits ?? [];
  const options = all.map(
    (one, i) => [one.id, one.kind === '' ? words.variantName(i + 1) : one.kind] as const,
  );
  return (
    <section className={s['part']} aria-label={words.component}>
      <h3 className={s['title']}>{words.component}</h3>
      {found.kind === 'main' ? (
        <>
          <TextRow
            key={shape.id}
            label={words.componentName}
            value={shape.component?.name ?? ''}
            mayBeEmpty
            onChange={(typed) => commands.nameComponent(typed)}
          />
          {all.length === 0 ? null : (
            <TraitFields
              key={`${shape.id} kind`}
              commands={commands}
              words={words}
              traits={traits}
              hasTwin={variants?.hasTwin ?? false}
            />
          )}
          {all.length < 2
            ? null
            : TURNS.map((by) => (
                <ChooseRow
                  key={`${shape.id} ${by}`}
                  label={by === 'press' ? words.onPress : words.onHover}
                  value={variants?.turns[by] ?? ''}
                  options={[['', words.staysVariant], ...options.filter(([id]) => id !== shape.id)]}
                  onChange={(id) => commands.turnTo(by, id === '' ? undefined : id)}
                />
              ))}
          <Button
            onClick={() => {
              const count = Math.max(1, all.length) + 1;
              commands.addVariant(words.variantName(count), words.firstVariant);
            }}
          >
            {words.addVariant}
          </Button>
          <Button onClick={() => commands.detach()}>{words.endComponent}</Button>
        </>
      ) : (
        <>
          <Muted>{words.copyOfComponent(name)}</Muted>
          {found.kit === undefined ? null : <Muted>{words.fromKit(found.kit)}</Muted>}
          {variants !== undefined && traits.length > 1 ? (
            <TraitChoices commands={commands} words={words} traits={traits} />
          ) : null}
          {variants === undefined || all.length < 2 || traits.length > 1 ? null : (
            <ChooseRow
              label={words.variantOf(variants.name ?? words.unnamedComponent)}
              value={variants.now}
              options={options}
              onChange={(id) => commands.switchVariant(id)}
            />
          )}
          {found.kit === undefined ? (
            <Button onClick={() => commands.showComponent()}>{words.showComponent}</Button>
          ) : null}
          <Button onClick={() => commands.resetCopy()}>{words.resetCopy}</Button>
          <Button onClick={() => commands.detach()}>{words.detachCopy}</Button>
        </>
      )}
    </section>
  );
}
