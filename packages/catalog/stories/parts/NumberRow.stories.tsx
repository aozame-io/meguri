/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';

import { useState } from '#hooks';

import { NumberRow } from '../../../meguri/src/fields';
import { InPanel } from './inPanel';

/** A number of the format panel, with its name before it: what is typed counts at once. */
const meta = {
  title: 'Parts/Fields/NumberRow',
  component: NumberRow,
  args: { label: 'Width', value: 120, onChange: fn() },
  render: function Kept({ value, onChange, ...rest }) {
    const [now, setNow] = useState(value);
    return (
      <InPanel rows>
        <NumberRow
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
} satisfies Meta<typeof NumberRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The unit is behind the number. More than `max` is not taken. */
export const WithLimits: Story = {
  args: { label: 'Opacity', value: 80, min: 0, max: 100, step: 5, unit: '%' },
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole('spinbutton', { name: /Opacity/u });
    await userEvent.clear(field);
    await userEvent.type(field, '250');
    await expect(args.onChange).toHaveBeenLastCalledWith(100);
  },
};

/** Several things are chosen that do not have the same number: the field is empty, until one is typed for all. */
export const Differing: Story = { args: { value: undefined } };
