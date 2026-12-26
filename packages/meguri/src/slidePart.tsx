/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import { SLIDE_SIZES, type Commands } from '@meguri-dev/core';
import { SLIDE_LAYOUTS, slideSizeOf } from '@meguri-dev/core/internal';

import { LayoutIcon } from '#icons';
import { Menu, MenuItem } from '#najimu-ui';

import { ChooseRow } from './fields';
import type { PanelProps } from './formatParts';

import s from './panel.module.css';

/** The slide that is shown, while nothing on it is chosen. */
export function SlidePart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const { slide } = editor.page();
  if (slide === undefined) return null;
  const size = slideSizeOf(slide);
  return (
    <section className={s['part']} aria-label={words.slide}>
      <h3 className={s['title']}>{words.slide}</h3>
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
    </section>
  );
}
