/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import type { Diagram } from 'meguri/preact';

import { FormatPanel } from '../../../meguri/src/formatPanel';
import { presented } from '../../../meguri/src/presented';
import { samples } from '../samples';
import { BesideDrawing } from './inPanel';

const FORMS = { isAsked: false, show: undefined, shown: () => undefined };
type Args = { label: string; diagram: Diagram; chosen: readonly string[] };
/** How the chosen things look and where they are. What it asks for depends on what is chosen in the drawing beside it. */
const meta: Meta<Args> = {
  title: 'Parts/Panels/FormatPanel',
  component: FormatPanel,
  args: { label: 'Sign-in flow', diagram: samples.signIn, chosen: [] },
  argTypes: { diagram: { control: false }, chosen: { control: false } },
  render: ({ label, diagram, chosen }) => (
    <BesideDrawing label={label} diagram={diagram} chosen={chosen}>
      {(stage, words) => (
        <FormatPanel
          editor={stage.editor}
          commands={stage.commands}
          words={words}
          math={false}
          screens={undefined}
          catalogs={[]}
          onDownload={() => Promise.resolve()}
          onText={() => undefined}
          toPresent={() => presented(stage, undefined)}
          narrow={false}
          forms={FORMS}
        />
      )}
    </BesideDrawing>
  ),
};
export default meta;
type Story = StoryObj<Args>;

/** Nothing is chosen: it is about the page. */
export const OfPage: Story = {};

export const OfShape: Story = { args: { chosen: ['form'] } };

export const OfLine: Story = { args: { chosen: ['b'] } };

/** More than one: they can be lined up, and what is changed is changed for all. */
export const OfSeveral: Story = { args: { chosen: ['start', 'form', 'right'] } };
