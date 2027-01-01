/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { bundled } from './sampleBundle';
import { lineKinds } from './sampleLineKinds';
import { people } from './samplePeople';
import { samples } from './samples';
import { tree } from './sampleTree';

const LOCKED = { control: false } as const;
/** The lines of `DiagramEditor`: where they end at shapes, and what a hand draws. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Lines',
  component: DiagramEditor,
  args: { label: 'Services', defaultDiagram: samples.gateway },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** A shape can have connection points of its own. They are seen while it is chosen, and the menu of the right button adds one where it was pressed. */
export const ConnectionPoints: Story = {
  play: inEnglish(plays.addPort),
};

/** A shape that is dragged from the list onto a line comes between the two that it joins. With Alt, a press in the list joins the new one with the chosen one. */
export const BetweenTwo: Story = {
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn },
  play: inEnglish(plays.putBetween),
};

/** On a phone or a tablet, a finger that stays on a shape of the list for a moment lifts it, and drags it to its place. Where the list lies over the drawing, it makes way. */
export const ByFinger: Story = {
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn },
  play: inEnglish(plays.liftByFinger),
};

/** “Freehand” in the toolbar draws the way the pointer goes: here a ring around a shape, which does not cover it. */
export const Freehand: Story = {
  play: inEnglish(plays.ringShape),
};

/** While “Freehand” is on, the format panel has a brush, which is wider where a pen is pressed harder, and lets only the pen draw. */
export const Painting: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.paintWave),
};

/** The eraser takes away what it goes over: a line gets a gap, and a shape that is chosen gets a bite. */
export const RubbingOut: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.rubOut),
};

/** The bucket fills a place up to the lines around it: here where the round forms lie on each other. */
export const FillingBetween: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.fillBetween),
};

/** While the points of a shape are shown, the pen adds lines to it. Where they meet, their points move together. */
export const Branches: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.drawBranches),
};

/** A stroke over the pieces that shapes cut each other into makes one shape of them. */
export const BuildingShapes: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.buildForms),
};

/** The tools for a rectangle, an ellipse and a text draw from corner to corner. R, O and T take them while nothing is chosen. With Shift the shape is as wide as high, and a single press puts one of the usual size. */
export const DrawnByHand: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.drawShapes),
};

/** A flow chart from nothing: a question grows with its text, the arrow beside it adds the step that follows, and a double click on the line writes the answer there. */
export const FirstFlow: Story = {
  args: { label: 'New flow', defaultDiagram: samples.empty },
  play: inEnglish(plays.askInFlow),
};

/** What a line can be: two strokes, a broad arrow, a pipe, a wire. It can go out to the sides first as between tables, have the slopes of an isometric drawing, and keep away from the shapes. */
export const KindsOfLines: Story = {
  args: { label: 'Lines', defaultDiagram: lineKinds },
};

/** “Bundle the lines” lets lines run side by side through a tie, and they follow it wherever it is dragged. A tapered arrow is broad where it begins and narrow where it ends. */
export const BundledLines: Story = {
  args: { label: 'Cables', defaultDiagram: bundled },
};

/** The buttons under “Arrange by the lines” find places for all at once: as a flow, a tree, a chart of an organization, a mind map, or rings. In a chart the last ones hang one under the other. */
export const OrganizationChart: Story = {
  args: { label: 'People', defaultDiagram: people },
  play: inEnglish(plays.makeChart),
};

/** A tree grows without the pointer: Alt+Enter adds a shape under the chosen one, and with Shift one beside it, with a line like the others. Alt and an arrow key go from shape to shape. */
export const TreeByKeyboard: Story = {
  args: { label: 'A release', defaultDiagram: tree },
  play: inEnglish(plays.growTree),
};

/** A mind map from an empty page: Tab adds a branch to the chosen shape, Enter one beside it. Everything finds its place and its color by itself, and Ctrl+. folds a branch away. */
export const MindMap: Story = {
  args: { label: 'New drawing', defaultDiagram: samples.empty },
  play: inEnglish(plays.growMind),
};
