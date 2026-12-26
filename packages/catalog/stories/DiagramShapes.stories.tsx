/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { openSigns } from './diagramShapes';
import { library } from './sampleEntities';

const LOCKED = { control: false } as const;
/** The shapes that `DiagramEditor` has in its list, on a page. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Shapes',
  component: DiagramEditor,
  args: { label: 'A library', defaultDiagram: library },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** Entities with their attributes and relations, and a few signs. All of them are in the list on the left. */
export const EntitiesAndSigns: Story = { play: inEnglish(openSigns) };
