/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** What the File menu of `DiagramEditor` makes of a drawing. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Files',
  component: DiagramEditor,
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** “Picture with settings…” in the File menu shows the picture before it is downloaded: its size, its margin, and what is behind it. */
export const PictureWithSettings: Story = {
  play: inEnglish(plays.makePicture),
};
