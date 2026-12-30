/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands, Look, Shape } from '@meguri-dev/core';
import { canRound, DASHES, dashName, SKETCH_FILLS, withTableLook } from '@meguri-dev/core/internal';

import { Choice, Heading, Muted } from '#najimu-ui';

import { colorNameNow } from './colorNames';
import { EdgeRows } from './edgeRows';
import { ChooseRow, ColorRow } from './fields';
import type { SomeProps } from './formatParts';
import { LengthRow } from './lengthRow';
import { NamedColors } from './namedColors';

import s from './panel.module.css';

/** The fill, the outline and the rest of the look that most shapes and lines have. */
export function LookPart({
  editor,
  words,
  ids,
  look,
  shape,
  byRule,
  commands,
}: SomeProps & { commands: Commands; look: Look; shape: Shape | undefined; byRule: boolean }) {
  const set = (change: Partial<Look>, group?: string): void => {
    editor.edit((page) => withTableLook(page, ids, change), group === undefined ? {} : { group });
  };
  const named = (part: 'fill' | 'stroke') => {
    const of = { editor, commands, part };
    return { called: colorNameNow(of), more: <NamedColors {...of} words={words} /> };
  };
  return (
    <section className={s['part']} aria-label={words.look}>
      <Heading level={3} className={s['title']}>
        {words.look}
      </Heading>
      {byRule ? <Muted>{words.byRule}</Muted> : null}
      {shape === undefined ? null : (
        <ColorRow
          words={words}
          label={words.fill}
          value={look.fill}
          standard="#ffffff"
          {...named('fill')}
          onChange={(fill) => set({ fill, gradient: undefined }, 'fill')}
        />
      )}
      <ColorRow
        words={words}
        label={words.stroke}
        value={look.stroke}
        standard="#000000"
        {...named('stroke')}
        onChange={(stroke) => set({ stroke }, 'stroke')}
      />
      <LengthRow
        {...{ editor, commands, words }}
        part="strokeWidth"
        label={words.strokeWidth}
        value={look.strokeWidth}
        min={0}
        max={100}
        step={0.5}
        onChange={(strokeWidth) => set({ strokeWidth }, 'width')}
      />
      <ChooseRow
        label={words.dash}
        value={dashName(look.dash)}
        options={[
          ['solid', words.dashes.solid],
          ['dashed', words.dashes.dashed],
          ['dotted', words.dashes.dotted],
        ]}
        onChange={(name) => set({ dash: DASHES[name] ?? [] })}
      />
      <LengthRow
        {...{ editor, commands, words }}
        part="opacity"
        label={words.opacity}
        value={look.opacity * 100}
        min={0}
        max={100}
        step={5}
        unit="%"
        onChange={(percent) => set({ opacity: percent / 100 }, 'opacity')}
      />
      <div className={s['checks']}>
        {shape === undefined || canRound(shape.shape) ? (
          <Choice
            type="checkbox"
            checked={look.rounded}
            onChange={(rounded: boolean) => set({ rounded })}
          >
            {words.rounded}
          </Choice>
        ) : null}
        {shape === undefined ? null : (
          <Choice
            type="checkbox"
            checked={look.shadow}
            onChange={(shadow: boolean) => set({ shadow })}
          >
            {words.shadow}
          </Choice>
        )}
        <Choice
          type="checkbox"
          checked={look.sketch !== undefined}
          onChange={(on: boolean) => set({ sketch: on ? { fill: 'hachure' } : undefined })}
        >
          {words.sketch}
        </Choice>
      </div>
      {shape === undefined ? null : <EdgeRows {...{ editor, commands, words, ids, look, shape }} />}
      {shape === undefined || look.sketch === undefined ? null : (
        <ChooseRow
          label={words.sketchFill}
          value={look.sketch.fill}
          options={SKETCH_FILLS.map((fill) => [fill, words.sketchFills[fill]])}
          onChange={(to) => {
            const fill = SKETCH_FILLS.find((one) => one === to) ?? 'hachure';
            set({ sketch: { ...look.sketch, fill } });
          }}
        />
      )}
    </section>
  );
}
