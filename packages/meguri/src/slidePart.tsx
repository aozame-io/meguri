/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { SLIDE_SIZES, type Commands } from '@meguri-dev/core';
import { SLIDE_LAYOUTS, slideSizeOf } from '@meguri-dev/core/internal';

import { LayoutIcon, PlusIcon } from '#icons';
import { useEffect, useRef } from '#jsx';
import { Heading, Menu, MenuItem, Muted, TextArea } from '#najimu-ui';

import { TurnsPart } from './enterPart';
import { valueOf, type FieldEvent } from './events';
import { ChooseRow } from './fields';
import type { PanelProps } from './formatParts';
import { ThemePart } from './themePart';

import s from './panel.module.css';

/** The slide that is shown, while nothing on it is chosen. */
export function SlidePart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const { slide } = editor.page();
  if (slide === undefined) return null;
  const size = slideSizeOf(slide);
  const diagrams = commands.pagesToShow();
  return (
    <>
      <section className={s['part']} aria-label={words.slide}>
        <Heading level={3} className={s['title']}>
          {words.slide}
        </Heading>
        <ChooseRow
          label={words.slideSize}
          value={size ?? 'other'}
          options={[
            ['wide', words.slideSizes.wide],
            ['standard', words.slideSizes.standard],
            ...(size === undefined
              ? [['other', words.otherSize(slide.width, slide.height)] as const]
              : []),
          ]}
          onChange={(to) => {
            if (to !== 'other') commands.sizeSlides(SLIDE_SIZES[to]);
          }}
        />
        <div className={s['row']}>
          <span className={s['name']}>{words.slideLayout}</span>
          <Menu label={words.slideLayout} icon={<LayoutIcon />}>
            {SLIDE_LAYOUTS.map((layout) => (
              <MenuItem
                key={layout}
                title={words.slideLayouts[layout]}
                onClick={() => commands.layOutSlide(layout)}
              />
            ))}
          </Menu>
        </div>
        {diagrams.length === 0 ? null : (
          <div className={s['row']}>
            <span className={s['name']}>{words.showDiagram}</span>
            <Menu label={words.showDiagram} icon={<PlusIcon />}>
              {diagrams.map(({ id, name }) => (
                <MenuItem key={id} title={name} onClick={() => commands.showOnSlide(id)} />
              ))}
            </Menu>
          </div>
        )}
      </section>
      <TurnsPart editor={editor} commands={commands} words={words} />
      <NotesPart key={editor.page().id} editor={editor} commands={commands} words={words} />
      <ThemePart commands={commands} diagram={editor.diagram()} words={words} />
    </>
  );
}

/** What the speaker wants to say, for the window of their own while presenting. */
function NotesPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const { notes = '' } = editor.page();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const field = ref.current?.querySelector('textarea') ?? null;
    if (field !== null && field.value !== notes) field.value = notes;
  }, [notes]);
  return (
    <section ref={ref} className={s['part']} aria-label={words.notes}>
      <Heading level={3} className={s['title']}>
        {words.notes}
      </Heading>
      <TextArea
        aria-label={words.notes}
        rows={4}
        defaultValue={notes}
        onInput={(event: FieldEvent) => commands.note(valueOf(event))}
      />
      <Muted>{words.notesHint}</Muted>
    </section>
  );
}
