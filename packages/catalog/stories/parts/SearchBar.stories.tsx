/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect, waitFor } from '@soroe/soroe/test';
import type { Diagram } from 'meguri/preact';

import { SearchBar } from '../../../meguri/src/searchBar';
import { inEnglish } from '../../texts/language';
import { samples } from '../samples';
import { BesideDrawing } from './inPanel';

type Args = { label: string; diagram: Diagram };
/** Finds texts of the drawing, goes from one to the next, and replaces them. In the editor, Ctrl+F opens it. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/SearchBar',
  component: SearchBar,
  args: { label: 'Sign-in flow', diagram: samples.signIn },
  argTypes: { diagram: { control: false } },
  render: ({ label, diagram }) => (
    <BesideDrawing label={label} diagram={diagram}>
      {(stage, words) => (
        <SearchBar asked={0} stage={stage} words={words} onClose={() => undefined} />
      )}
    </BesideDrawing>
  ),
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** It says how many there are, and chooses the one that it is at in the drawing. */
export const Finding: Story = {
  play: inEnglish(async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole('searchbox'), 'phone');
    await waitFor(() => expect(canvas.getByText(/1.*1/u)).toBeVisible());
  }),
};
