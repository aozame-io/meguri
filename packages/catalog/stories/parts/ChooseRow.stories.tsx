/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';

import { useState } from '#hooks';

import { ChooseRow, type ChooseRowProps } from '../../../meguri/src/fields';
import { InPanel } from './inPanel';

/** One of a few, with its name before it. */
const meta: Meta<ChooseRowProps<string>> = {
  title: 'Parts/Fields/ChooseRow',
  component: ChooseRow,
  args: {
    label: 'Line',
    value: 'solid',
    options: [
      ['solid', 'Solid'],
      ['dashed', 'Dashed'],
      ['dotted', 'Dotted'],
    ],
    onChange: fn(),
  },
  render: function Kept({ value, onChange, ...rest }) {
    const [now, setNow] = useState(value);
    return (
      <InPanel rows>
        <ChooseRow
          {...rest}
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

export const Default: StoryObj<ChooseRowProps<string>> = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.selectOptions(canvas.getByRole('combobox', { name: /Line/u }), 'dashed');
    await expect(args.onChange).toHaveBeenLastCalledWith('dashed');
  },
};
