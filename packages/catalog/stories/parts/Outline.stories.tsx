/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import type { Diagram } from 'meguri/preact';

import { Outline } from '../../../meguri/src/outline';
import { samples } from '../samples';
import { BesideDrawing } from './inPanel';

type Args = { label: string; diagram: Diagram };
/** All that is on the page, as a list: to choose, name, hide and lock, and to drag into another order. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/Outline',
  component: Outline,
  args: { label: 'Services', diagram: samples.services },
  argTypes: { diagram: { control: false } },
  render: ({ label, diagram }) => (
    <BesideDrawing label={label} diagram={diagram}>
      {(stage, words) => <Outline stage={stage} words={words} />}
    </BesideDrawing>
  ),
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};

/** A page with nothing on it has only its layer. */
export const EmptyPage: Story = { args: { label: 'New drawing', diagram: samples.empty } };
