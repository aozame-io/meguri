/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, fn } from '@soroe/soroe/test';
import { drawSvg } from 'meguri/preact';

import { Card } from '../../../app/src/card';
import { samples } from '../samples';

import s from './parts.module.css';

/** A drawing in the list that the app begins with. Its picture or its name opens it. */
const meta = {
  title: 'Parts/App/Card',
  component: Card,
  args: {
    name: 'Sign-in flow',
    picture: drawSvg(samples.signIn),
    children: 'Yesterday',
    onOpen: fn(),
  },
  render: (args) => (
    <ul className={s['cards']}>
      <Card {...args} />
    </ul>
  ),
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Sign-in flow' }));
    await expect(args.onOpen).toHaveBeenCalled();
  },
};

/** A drawing that is too large for a small picture has none. */
export const WithoutPicture: Story = { args: { picture: undefined } };
