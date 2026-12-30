/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** `DiagramEditor` for the way through the screens of an app. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Screens',
  component: DiagramEditor,
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** The flow of the screens begins with their names: press “Screen” in the list of shapes, type a name, and Tab gives the next one with a line. A line says what is done, and in brackets when it leads there. The same drawing can be tried. */
export const ScreensByName: Story = {
  args: { label: 'New flow', defaultDiagram: samples.empty },
  parameters: { visual: { maxDiffPixels: 20 } },
  play: inEnglish(plays.nameScreens),
};
