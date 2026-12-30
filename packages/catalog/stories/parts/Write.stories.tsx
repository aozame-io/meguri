/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';

import { Write } from '../../../meguri/src/commentWrite';
import { InPanel } from './inPanel';

/** The field for a comment or a reply. Ctrl+Enter or ⌘Enter sends it too. */
const meta = {
  title: 'Parts/Comments/Write',
  component: Write,
  args: { label: 'Comment', send: 'Send', onSend: fn() },
  render: (args) => (
    <InPanel rows>
      <Write {...args} />
    </InPanel>
  ),
} satisfies Meta<typeof Write>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing is sent while the field is empty: the focus goes into it. */
export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const send = canvas.getByRole('button', { name: 'Send' });
    await userEvent.click(send);
    const field = canvas.getByRole('textbox', { name: 'Comment' });
    await expect(field).toHaveFocus();
    await expect(args.onSend).not.toHaveBeenCalled();
    await userEvent.type(field, 'Looks good');
    await userEvent.click(send);
    await expect(args.onSend).toHaveBeenCalledWith('Looks good');
    await expect(field).toHaveValue('');
  },
};

/** What is written already can be changed, or left as it is. */
export const Changing: Story = {
  args: { text: 'Looks good', send: 'Save', cancel: 'Cancel', onCancel: fn() },
};
