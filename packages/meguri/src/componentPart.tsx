/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';

import { Button, Muted } from '#soroe-ui';

import { ChooseRow, TextRow } from './fields';
import type { DiagramWords } from './words';

import s from './panel.module.css';

/**
 * What the chosen shape has to do with components: its name and its variants when it is one, and when it is a copy, the
 * variant that it is and the way back.
 */
export function ComponentPart({ commands, words }: { commands: Commands; words: DiagramWords }) {
  const found = commands.component();
  if (found === undefined) return null;
  const { kind, shape, name = words.unnamedComponent } = found;
  const variants = commands.variants();
  const all = variants?.all ?? [];
  return (
    <section className={s['part']} aria-label={words.component}>
      <h3 className={s['title']}>{words.component}</h3>
      {kind === 'main' ? (
        <>
          <TextRow
            key={shape.id}
            label={words.componentName}
            value={shape.component?.name ?? ''}
            mayBeEmpty
            onChange={(typed) => commands.nameComponent(typed)}
          />
          {all.length === 0 ? null : (
            <TextRow
              key={`${shape.id} kind`}
              label={words.variant}
              value={shape.component?.kind ?? ''}
              onChange={(typed) => commands.nameVariant(typed)}
            />
          )}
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
          {variants === undefined || all.length < 2 ? null : (
            <ChooseRow
              label={words.variantOf(variants.name ?? words.unnamedComponent)}
              value={variants.now}
              options={all.map((one, i) => [
                one.id,
                one.kind === '' ? words.variantName(i + 1) : one.kind,
              ])}
              onChange={(id) => commands.switchVariant(id)}
            />
          )}
          <Button onClick={() => commands.showComponent()}>{words.showComponent}</Button>
          <Button onClick={() => commands.resetCopy()}>{words.resetCopy}</Button>
          <Button onClick={() => commands.detach()}>{words.detachCopy}</Button>
        </>
      )}
    </section>
  );
}
