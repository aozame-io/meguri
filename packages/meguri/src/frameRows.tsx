/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Shape } from '@meguri-dev/core';
import { isFrame, placedAt } from '@meguri-dev/core/internal';

import { Button, Select } from '#najimu-ui';

import { valueOf, type FieldEvent } from './events';
import type { PanelProps } from './formatParts';
import { FRAME_SIZES, SIZE_GROUPS, sizeCalled, sizeNameOf, type Size } from './frameSizes';

import s from './panel.module.css';

const OTHER = 'other';

/** Gives a frame the size of a paper or of a screen, by its name. What lies in it stays where it is, or goes by its anchors. */
export function FrameRows({ editor, words, shape }: PanelProps & { shape: Shape }) {
  const { family, placed } = editor.scene();
  const box = placed.get(shape.id)?.box;
  if (box === undefined || !isFrame(family, shape)) return null;
  const name = sizeNameOf(box);
  const names: Readonly<Record<string, string>> = words.sizeNames;
  const resize = ({ width, height }: Size): void => {
    const now = editor.scene().placed.get(shape.id)?.box ?? box;
    editor.edit((page) => placedAt(page, new Map([[shape.id, { ...now, width, height }]])));
  };
  const choose = (event: FieldEvent): void => {
    const size = sizeCalled(valueOf(event));
    if (size !== undefined) resize(size);
  };
  return (
    <>
      <label className={s['row']}>
        <span className={s['name']}>{words.frameSize}</span>
        <span className={s['choose']}>
          <Select value={name ?? OTHER} onChange={choose}>
            {name === undefined ? <option value={OTHER}>{words.otherSheet}</option> : null}
            {SIZE_GROUPS.map((group) => (
              <optgroup key={group} label={words.sizeGroups[group]}>
                {FRAME_SIZES[group].map(([one]) => (
                  <option key={one} value={one}>
                    {names[one] ?? one}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </span>
      </label>
      <Button
        size="s"
        disabled={box.width === box.height}
        onClick={() => resize({ width: box.height, height: box.width })}
      >
        {words.turnFrame}
      </Button>
    </>
  );
}
