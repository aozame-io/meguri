/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import type { Diagram } from 'meguri/preact';

import { PageTabs } from '../../../meguri/src/pageTabs';
import { samples } from '../samples';
import { BesideDrawing } from './inPanel';

type Args = { label: string; diagram: Diagram };
/** The pages of a drawing. A double click names one, and a drag puts it elsewhere. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/PageTabs',
  component: PageTabs,
  args: { label: 'Services', diagram: samples.services },
  argTypes: { diagram: { control: false } },
  render: ({ label, diagram }) => (
    <BesideDrawing label={label} diagram={diagram}>
      {(stage, words) => <PageTabs stage={stage} words={words} readOnly={false} isList />}
    </BesideDrawing>
  ),
};
export default meta;
type Story = StoryObj<Args>;

export const Default: Story = {};
