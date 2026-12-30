/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';

import { useState } from '#hooks';

import { ColorRow, type ColorRowProps } from '../../../meguri/src/fields';
import { InPanel } from './inPanel';
import { useWords } from './useWords';

/** A color of the format panel. The button opens what it is chosen with. */
const meta: Meta<Omit<ColorRowProps, 'words'>> = {
  title: 'Parts/Fields/ColorRow',
  component: ColorRow,
  args: { label: 'Text', value: '#1f5fbf', onChange: fn() },
  render: function Kept({ value, onChange, ...rest }) {
    const [now, setNow] = useState(value);
    const words = useWords();
    return (
      <InPanel rows>
        <ColorRow
          {...rest}
          words={words}
          value={now}
          onChange={(next) => {
            setNow(next);
            onChange(next);
          }}
        />
      </InPanel>
    );
  },
};
export default meta;
type Story = StoryObj<Omit<ColorRowProps, 'words'>>;

export const Default: Story = {};

/** With `standard` there may be no color at all: the check mark switches it on, with that one first. */
export const MayBeNone: Story = {
  args: { label: 'Fill', value: undefined, standard: '#fbf3c0' },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('checkbox', { name: 'Fill' }));
    await expect(args.onChange).toHaveBeenLastCalledWith('#fbf3c0');
    await expect(await canvas.findByRole('button', { name: /Fill/u })).toBeVisible();
  },
};
