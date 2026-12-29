/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** Slides in `DiagramEditor`: pages of a fixed size, that the list on the left adds and puts in order. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Slides',
  component: DiagramEditor,
  args: { label: 'Talk', defaultDiagram: samples.talk },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** “Make slides” in the File menu begins. The plus button asks for a layout, and adds a slide with places for its texts. */
export const FirstSlides: Story = {
  args: { defaultDiagram: samples.empty },
  play: inEnglish(plays.makeSlides),
};

/** A theme gives all slides its colors and fonts. The colors are styles too, and a shape that is added has them. */
export const Themes: Story = {
  play: inEnglish(plays.dressSlides),
};

/** “Present” in the bar begins. Shown to others, a slide has the whole screen. A click or an arrow key goes on to the next, and the buttons go when the pointer rests. */
export const SlideShow: Story = {
  play: inEnglish(plays.showSlides),
};

/** Things can come up one after the other. “Coming up” in the panel says how, and with which press. */
export const ComingUp: Story = {
  args: { defaultDiagram: samples.beds },
  play: inEnglish(plays.orderTurns),
};

/** Charts are shapes with a table of numbers behind them. Cells of a spreadsheet can be pasted into it. */
export const Charts: Story = {
  args: { defaultDiagram: samples.harvest },
  play: inEnglish(plays.countHarvest),
};
