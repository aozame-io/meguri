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

/** A font from another site. The editor names the site and asks before it loads the font, as that site learns of it. */
export const FontsFromTheWeb: Story = {
  args: { label: 'Sign', defaultDiagram: samples.webFont },
};

/** A font that is not in the list, by its name: one of the device, one of Google Fonts, or one at a web address. */
export const AnotherFont: Story = {
  args: { label: 'Cards', defaultDiagram: samples.faint },
  play: inEnglish(plays.askForFont),
};

/** A font that came with a link has only the letters that were in the drawing. The format panel says which ones are not in it. */
export const FontWithSomeLetters: Story = {
  args: { label: 'Sign', defaultDiagram: samples.cutFont },
  play: inEnglish(plays.seeLetters),
};
