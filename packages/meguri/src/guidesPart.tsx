/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Commands } from '@meguri-dev/core';
import { GUIDE_AXES, NO_GUIDES, withGuide } from '@meguri-dev/core/internal';

import { TrashIcon } from '#icons';
import { Button, Choice, Heading, ToolButton } from '#najimu-ui';

import { NumberRow } from './fields';
import type { PanelProps } from './formatParts';
import { restIf } from './rest';

import s from './panel.module.css';

/** The rulers, and where the guide lines are: for the keyboard, and for a place that has to be exact. */
export function GuidesPart({ editor, commands, words }: PanelProps & { commands: Commands }) {
  const { guides = NO_GUIDES } = editor.page();
  const isOn = commands.hasRulers();
  return (
    <section className={s['part']} aria-label={words.rulers} {...restIf(!isOn)}>
      <Heading level={3} className={s['title']}>
        {words.rulers}
      </Heading>
      <Choice type="checkbox" checked={isOn} onChange={(on: boolean) => commands.showRulers(on)}>
        {words.showRulers}
      </Choice>
      {isOn
        ? GUIDE_AXES.map((axis) => (
            <div key={axis} className={s['guides']}>
              {guides[axis].map((place, which) => {
                const name = words.guideLine[axis](which + 1);
                return (
                  <div key={name} className={s['layer']}>
                    <NumberRow
                      label={name}
                      value={place}
                      onChange={(to) =>
                        editor.edit((page) => withGuide(page, { axis, which }, to), {
                          group: `guide ${axis} ${String(which)}`,
                        })
                      }
                    />
                    <ToolButton
                      icon={<TrashIcon />}
                      label={words.removeGuide(name)}
                      onClick={() => {
                        commands.showRulers(true);
                        editor.edit((page) => withGuide(page, { axis, which }, undefined));
                      }}
                    />
                  </div>
                );
              })}
              <Button onClick={() => commands.addGuide(axis)}>{words.addGuide[axis]}</Button>
            </div>
          ))
        : null}
    </section>
  );
}
