/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { expect } from '@soroe/soroe/test';
import type { Diagram } from 'meguri/preact';

import { Palette } from '../../../meguri/src/palette';
import { usedOn } from '../../../meguri/src/usedShapes';
import { inEnglish } from '../../texts/language';
import { samples } from '../samples';
import { BesideDrawing } from './inPanel';

type Args = { label: string; diagram: Diagram };
/** The shapes to put on the page. A press puts one in the middle, and a drag in its place. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/Palette',
  component: Palette,
  args: { label: 'Sign-in flow', diagram: samples.signIn },
  argTypes: { diagram: { control: false } },
  render: ({ label, diagram }) => (
    <BesideDrawing label={label} diagram={diagram}>
      {(stage, words) => (
        <Palette
          stage={() => stage}
          words={words}
          used={usedOn(stage.editor.page())}
          hasTemplates
          onAdded={() => undefined}
          onPictures={() => undefined}
        />
      )}
    </BesideDrawing>
  ),
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** What is typed is looked for in the names, and in what a shape is used for. */
export const Finding: Story = {
  play: inEnglish(async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole('searchbox'), 'database');
    await expect(await canvas.findByRole('button', { name: /cylinder/iu })).toBeVisible();
  }),
};
