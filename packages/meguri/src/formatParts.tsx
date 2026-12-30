/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import {
  type Commands,
  type Editor,
  type Page,
  type Shape,
  type ThingId,
  NO_THING,
} from '@meguri-dev/core';
import { isFrame, placedAt, turnedTo } from '@meguri-dev/core/internal';

import { Choice, Heading } from '#najimu-ui';

import { ColorRow, NumberRow } from './fields';
import { Fold } from './fold';
import { FrameRows } from './frameRows';
import { LengthRow } from './lengthRow';
import { NudgeRows } from './nudgeRows';
import { restIf } from './rest';
import type { DiagramWords } from './words';

import s from './panel.module.css';

export type PanelProps = { editor: Editor; words: DiagramWords };
export type SomeProps = PanelProps & { ids: readonly ThingId[] };

type PlaceProps = PanelProps & { commands: Commands; shape: Shape; narrow: boolean };
/** Where one shape is, and how large. On a phone that is mostly done with the fingers, so only a frame shows its size at once. */
export function PlacePart({ editor, commands, words, shape, narrow }: PlaceProps) {
  const placed = editor.scene().placed.get(shape.id);
  if (placed === undefined) return null;
  const { box } = placed;
  // In a container the place is told from its corner, as long as that is not turned
  const { family } = editor.scene();
  const outer = editor.scene().placed.get(family.byId.get(shape.parent ?? '')?.id ?? NO_THING);
  const from = outer?.rotation === 0 ? outer.box : { x: 0, y: 0 };
  const start = { x: from.x, y: from.y, width: 0, height: 0 };
  const row = (name: 'x' | 'y' | 'width' | 'height') => {
    const field = {
      label: words[name],
      value: box[name] - start[name],
      onChange: (value: number): void => {
        // Where it is by now: two fields can change before the panel is drawn again
        const now = editor.scene().placed.get(shape.id)?.box ?? box;
        editor.edit(
          (page) => placedAt(page, new Map([[shape.id, { ...now, [name]: value + start[name] }]])),
          {
            group: `${shape.id} ${name}`,
          },
        );
      },
    };
    return name === 'x' || name === 'y' ? (
      <NumberRow {...field} />
    ) : (
      <LengthRow {...{ editor, commands, words }} {...field} part={name} min={1} />
    );
  };
  const rows = (
    <>
      <div className={s['pairs']}>
        {row('x')}
        {row('y')}
        {row('width')}
        {row('height')}
        <NumberRow
          label={words.rotation}
          value={placed.rotation}
          unit="°"
          onChange={(angle) => {
            editor.edit((page) => turnedTo(page, [shape.id], angle), { group: `${shape.id} turn` });
          }}
        />
      </div>
      <FrameRows editor={editor} words={words} shape={shape} />
    </>
  );
  return (
    <section className={s['part']} aria-label={words.place}>
      {narrow ? (
        <Fold editor={editor} title={words.place} isNear isSet={isFrame(family, shape)}>
          {rows}
        </Fold>
      ) : (
        <>
          <Heading level={3} className={s['title']}>
            {words.place}
          </Heading>
          {rows}
        </>
      )}
    </section>
  );
}

export type PagePartProps = PanelProps & {
  commands: Commands;
  math: boolean;
  /** The switch for the soft colors was pressed. */
  onSoft?: ((soft: boolean) => void) | undefined;
};
/** The page, while nothing on it is chosen. */
export function PagePart({ editor, commands, words, math, onSoft }: PagePartProps) {
  const page = editor.page();
  const isSoft = commands.isSoft();
  const set = (change: Partial<Page>, group?: string): void => {
    editor.edit((now) => ({ ...now, ...change }), group === undefined ? {} : { group });
  };
  const isUsual = !editor.state().whitePaper && page.math !== true && page.gridSize === 10;
  return (
    <section className={s['part']} aria-label={words.page}>
      <Heading level={3} className={s['title']}>
        {words.page}
      </Heading>
      <Choice type="checkbox" checked={page.grid} onChange={(grid: boolean) => set({ grid })}>
        {words.grid}
      </Choice>
      <ColorRow
        label={words.background}
        value={page.background}
        standard="#ffffff"
        words={words}
        onChange={(background) => set({ background }, 'background')}
      />
      {isSoft === undefined ? null : (
        <Choice
          type="checkbox"
          checked={isSoft}
          onChange={(soft: boolean) => {
            commands.setSoft(soft);
            onSoft?.(soft);
          }}
        >
          {words.softColors}
        </Choice>
      )}
      <div className={s['loose']} {...restIf(isUsual)}>
        {page.slide === undefined ? (
          <Choice
            type="checkbox"
            checked={editor.state().whitePaper}
            onChange={(whitePaper: boolean) => editor.set({ whitePaper })}
          >
            {words.whitePaper}
          </Choice>
        ) : null}
        {math ? (
          <Choice
            type="checkbox"
            checked={page.math === true}
            onChange={(on: boolean) => set({ math: on ? true : undefined })}
          >
            {words.formulas}
          </Choice>
        ) : null}
        <NumberRow
          label={words.gridSize}
          value={page.gridSize}
          min={1}
          max={200}
          onChange={(gridSize) => set({ gridSize }, 'grid')}
        />
        <NudgeRows editor={editor} words={words} />
      </div>
    </section>
  );
}
