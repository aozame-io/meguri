/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';

import { useState } from '#hooks';

import { TextRow } from '../../../meguri/src/fields';
import { InPanel } from './inPanel';

/** A name or another short text of the format panel. */
const meta = {
  title: 'Parts/Fields/TextRow',
  component: TextRow,
  args: { label: 'Name', value: 'Sign in', onChange: fn() },
  render: function Kept({ value, onChange, ...rest }) {
    const [now, setNow] = useState(value);
    return (
      <InPanel rows>
        <TextRow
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
} satisfies Meta<typeof TextRow>;
export default meta;
type Story = StoryObj<typeof meta>;

/** An empty field changes nothing, and shows the text again when it is left. */
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole('textbox', { name: 'Name' });
    await userEvent.clear(field);
    await userEvent.tab();
    await expect(field).toHaveValue('Sign in');
    await expect(args.onChange).not.toHaveBeenCalled();
  },
};

/** With `mayBeEmpty`, nothing is a text too. */
export const MayBeEmpty: Story = { args: { label: 'Tag', value: '', mayBeEmpty: true } };
