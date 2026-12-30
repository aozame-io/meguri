/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { patched, screenOf, withScreen } from '@meguri-dev/core/internal';

import { ComboBox, Heading, Muted } from '#najimu-ui';

import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** A screen of the app that a shape can show. */
export type ScreenChoice = {
  /** What `screens` is asked for, and what the file holds. */
  readonly name: string;
  /** What the reader finds it by. */
  readonly title: string;
  /** The title over those that belong together. */
  readonly group?: string;
};

/** Which screen of the app the shape shows. */
export function ScreenPart({
  editor,
  words,
  shape,
  screens,
}: PanelProps & { shape: Shape; screens: readonly ScreenChoice[] }) {
  const items = screens.map(({ name, title, group }) => ({
    id: name,
    title,
    // Two may have the same title, and a reader may know the name only
    description: name,
    ...(group === undefined ? {} : { group }),
  }));
  const name = screenOf(shape);
  const known = items.find(({ id }) => id === name);
  return (
    <section className={s['part']} aria-label={words.screen}>
      <Heading level={3} className={s['title']}>
        {words.screen}
      </Heading>
      <ComboBox
        key={shape.id}
        aria-label={words.screen}
        placeholder={words.chooseScreen}
        items={items}
        value={known ?? (name === undefined ? undefined : { id: name, title: name })}
        onChange={(chosen) => {
          if (chosen?.id === name) return;
          editor.edit((page) => patched(page, [shape.id], (one) => withScreen(one, chosen?.id)));
        }}
      />
      {name === undefined || known !== undefined ? null : <Muted>{words.unknownScreen}</Muted>}
    </section>
  );
}
