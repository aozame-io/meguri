/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** `DiagramEditor` as it is looked at: other ways to see a drawing, and what the editor finds in it. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Seeing',
  component: DiagramEditor,
  args: { label: 'A shop', defaultDiagram: samples.faint },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** Texts that are hard to read are in a list. The color of one of them is made darker until it can be read. */
export const HardToRead: Story = {
  args: { label: 'Cards', defaultDiagram: samples.faint },
  play: inEnglish(plays.fixFaint),
};

/** Only the drawing, with the panels out of the way. */
export const OnlyTheDrawing: Story = {
  args: { label: 'Cards', defaultDiagram: samples.faint },
  play: inEnglish(plays.hidePanels),
};

/** Only the outlines of the shapes, without their colors and effects. */
export const OnlyOutlines: Story = {
  args: { label: 'Glass', defaultDiagram: samples.seenThrough },
  play: inEnglish(plays.seeOutlines),
};

/** The drawing in the dots that a picture of it would have. */
export const InPixels: Story = {
  args: { label: 'Glass', defaultDiagram: samples.seenThrough },
  play: inEnglish(plays.seeDots),
};

/** Colors that are nearly those of a style are in a list. A press lets them go by it. */
export const NearlyAStyle: Story = {
  args: { label: 'Shop', defaultDiagram: samples.strays },
  play: inEnglish(plays.useStyles),
};
