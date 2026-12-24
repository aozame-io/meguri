/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { withComponentName } from '@meguri-dev/core/internal';

import { Button, Muted } from '#soroe-ui';

import { TextRow } from './fields';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** What the chosen shape has to do with components: its name when it is one, and the way back when it is a copy. */
export function ComponentPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const found = commands.component();
  if (found === undefined) return null;
  const { kind, shape, name = words.unnamedComponent } = found;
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
            onChange={(typed) => {
              editor.edit((page) => withComponentName(page, shape.id, typed), {
                group: `${shape.id} name`,
              });
            }}
          />
          <Button onClick={() => commands.detach()}>{words.endComponent}</Button>
        </>
      ) : (
        <>
          <Muted>{words.copyOfComponent(name)}</Muted>
          <Button onClick={() => commands.showComponent()}>{words.showComponent}</Button>
          <Button onClick={() => commands.resetCopy()}>{words.resetCopy}</Button>
          <Button onClick={() => commands.detach()}>{words.detachCopy}</Button>
        </>
      )}
    </section>
  );
}
