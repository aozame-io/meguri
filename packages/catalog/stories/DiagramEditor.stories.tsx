/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { mathjax } from 'meguri/math';
import { DiagramEditor, writeDrawio, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/**
 * Draws diagrams: shapes that are joined by lines, on one page or several, opened and saved as `.drawio` files.
 *
 * - It comes from `meguri`, a package of its own beside `@najimu/ui`
 * - Drag from the arrow beside a chosen shape to another one to join them, or press the arrow to add a joined shape
 * - Double-click a shape to write on it. The keyboard reaches everything too: Enter chooses the first shape, Tab the
 *   next, and the arrow keys move it
 * - What a file holds that the editor does not know stays in it when it is saved
 * - Say in `label` what the drawing is, and give it a height with `className`
 */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/DiagramEditor',
  component: DiagramEditor,
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

export const Default: Story = {
  play: inEnglish(plays.chooseFirst),
};

/** A new drawing. A press on a shape in the list puts it in the middle, a mouse can drag it to its place. */
export const Empty: Story = {
  args: { label: 'New diagram', defaultDiagram: samples.empty },
  play: inEnglish(plays.addRectangle),
};

/** Ctrl+F finds a text on any page, the pencil there puts other words in its place, and the overview in the corner shows which part of the page is in sight. */
export const Finding: Story = {
  // On a phone, taking the picture hides the scrollbar, and the small map follows that only 150 ms later
  parameters: { visual: { ignoreSelectors: ['.meguri-map'] } },
  play: inEnglish(plays.findText),
};

/** “Follow the lines” shows one shape with what it is joined with. A press on another one goes on to that, and the plus sign shows what is further away. */
export const Exploring: Story = {
  args: { label: 'Services', defaultDiagram: samples.running },
  play: inEnglish(plays.exploreServices),
};

/** “Present the pages” in the File menu shows them one at a time over the whole window. The arrow keys turn them. */
export const Presenting: Story = {
  play: inEnglish(plays.presentPages),
};

/** Tags are names that things share. The format panel chooses, hides and shows all that have one. */
export const Tags: Story = {
  play: inEnglish(plays.hideByTag),
};

/** Containers hold shapes: drag one in or out, move them together, and fold the container with the sign at its title. */
export const Containers: Story = {
  args: { label: 'An order', defaultDiagram: samples.order },
  play: inEnglish(plays.foldOrder),
};

/** “My shapes” keeps what is used often: choose something, press the plus sign, and put it on any page. */
export const OwnShapes: Story = {
  args: {
    label: 'An order',
    defaultDiagram: samples.order,
    defaultOwnShapes: [{ name: 'Sign-in', drawing: writeDrawio(samples.signIn) }],
  },
  play: inEnglish(plays.keepShape),
};

/** “Find a shape” looks through every kind of shape. Lifelines take messages at the height where they are let go. */
export const SequenceDiagram: Story = {
  args: { label: 'Sign-in', defaultDiagram: samples.sequence },
  play: inEnglish(plays.findLifeline),
};

/** New lines go around the shapes in between, and find another way when a shape is moved into theirs. */
export const AroundShapes: Story = {
  args: { label: 'Around shapes', defaultDiagram: samples.around },
  play: inEnglish(plays.drawnThings(9)),
};

/** A text of Mermaid or SQL becomes shapes and lines that can be edited, with “Insert from text” in the File menu. */
export const FromText: Story = {
  args: { label: 'From a text', defaultDiagram: samples.fromText },
  play: inEnglish(plays.drawnThings(13)),
};

/** A right click, a long press or the menu key brings up what can be done with the thing there. */
export const RightClick: Story = {
  args: { label: 'An order', defaultDiagram: samples.fromText },
  play: inEnglish(plays.askForMenu),
};

/** A line can have several texts: its own, and others at its ends or anywhere along it. */
export const TextsOnLines: Story = {
  args: { label: 'A shop', defaultDiagram: samples.relation },
  play: inEnglish(plays.writeAtEnds),
};

/** Ctrl+Shift+Y, or the menu of the right button, makes shapes as large as their texts. */
export const LargeAsText: Story = {
  play: inEnglish(plays.fitTexts),
};

/** A shape gets another form from the menu of a right click or in the format panel, and keeps its place, its text, its lines and its colors. */
export const ChangeOfShape: Story = {
  args: { label: 'Another shape', defaultDiagram: samples.fromText },
  play: inEnglish(plays.changeForm),
};

/** While a text is typed, the buttons beside it make the chosen letters bold, larger or red, and leave the others as they are. */
export const LettersOfText: Story = {
  play: inEnglish(plays.changeLetters),
};

/** Where lines cross, one can hop over the other: “Crossings” in the format panel gives it a bow, a gap or a peak. */
export const Crossings: Story = {
  args: { label: 'Wiring', defaultDiagram: samples.wired },
  play: inEnglish(plays.hopLines),
};

/** What was made of a text can be changed by that text later: “Edit the text” in the format panel shows it beside the drawing. */
export const EditedByText: Story = {
  args: { label: 'Edited by its text', defaultDiagram: samples.empty },
  play: inEnglish(plays.changeByText),
};

/** The first press chooses a table, the next one a cell. Tab writes on in the next cell, and adds a row after the last. */
export const Tables: Story = {
  args: { label: 'Prices', defaultDiagram: samples.prices },
  play: inEnglish(plays.chooseTable),
};

/** “Insert a template” in the File menu has drawings to begin with. Those of the app, in `templates`, come first. */
export const Templates: Story = {
  args: {
    label: 'New diagram',
    defaultDiagram: samples.empty,
    templates: [{ name: 'Sign-in', drawing: writeDrawio(samples.signIn) }],
  },
  play: inEnglish(plays.insertTemplate),
};

/** The names in the text are filled in with data. With `readOnly`, a click opens the link of a shape. */
export const LinksAndData: Story = {
  args: { label: 'Services', defaultDiagram: samples.services },
  play: inEnglish(plays.changeOwner),
};

/** A frame with auto layout is as large as what lies in it. Write more in a button, and everything around it makes room. */
export const AutoLayout: Story = {
  args: { label: 'A card', defaultDiagram: samples.card },
  play: inEnglish(plays.fillCard),
};

/** Cards that go into another line when there is no room for them. Each line is filled, and no card gets too narrow. */
export const Wrapping: Story = {
  args: { label: 'Teas', defaultDiagram: samples.teas },
  play: inEnglish(plays.turnWrap),
};

/** Pull the screen larger: the button stays at the bottom, the field grows, and “Close” keeps to the right. */
export const HeldToSides: Story = {
  args: { label: 'Search', defaultDiagram: samples.search },
  play: inEnglish(plays.holdClose),
};

/** Change a component, and all its copies change with it. What a copy has of its own, like the names here, stays. A copy can also be another variant, like the button of what is sold out. */
export const Components: Story = {
  args: { label: 'Products', defaultDiagram: samples.products },
  play: inEnglish(plays.changeComponent),
};

/** The list of what is on the page: choose, hide and lock there, and drag a line to change the order. */
export const Contents: Story = {
  args: { label: 'Products', defaultDiagram: samples.products },
  play: inEnglish(plays.listContents),
};

/** Variants can differ in several properties, here in the state and the size of a button. A copy has a list for each. */
export const VariantProperties: Story = {
  args: { label: 'Buttons', defaultDiagram: samples.sizes },
  play: inEnglish(plays.chooseSize),
};

/** “Try the screens” brings components to life: a press turns the switches, and the button is darker under the pointer. */
export const Reactions: Story = {
  args: { label: 'Settings', defaultDiagram: samples.settings },
  play: inEnglish(plays.trySwitches),
};

/** With `kits`, an app gives components and styles of other drawings. When there is a newer version, “Update” brings it to all copies. */
export const Kits: Story = {
  args: { label: 'Sign up', defaultDiagram: samples.signUp, kits: samples.kits },
  play: inEnglish(plays.updateKit),
};

/** Forms drawn with “Pen” in the toolbar. Double-click one to see its points: move them, add more, or make them round. */
export const DrawnWithThePen: Story = {
  args: { label: 'A cup of tea', defaultDiagram: samples.cup },
  play: inEnglish(plays.shapeCup),
};

/** Choose several shapes to make one of them: put together, cut out of each other, or only where they overlap. What it was made of can still be moved. */
export const OneShapeOfSeveral: Story = {
  args: { label: 'A ticket', defaultDiagram: samples.ticket },
  play: inEnglish(plays.cutTicket),
};

/** A picture can show all of itself, fill its frame, be cut, or be round: double-click it, and its handles cut. */
export const PicturesInFrames: Story = {
  args: { label: 'Hills', defaultDiagram: samples.hills },
  play: inEnglish(plays.cropHills),
};

/** Colors and texts with a name. Change one in the panel while nothing is chosen, and all that goes by it follows. */
export const Styles: Story = {
  args: { label: 'A shop', defaultDiagram: samples.shop },
  play: inEnglish(plays.changeStyle),
};

/** Lines that stand further apart, and letters with more or less room between them. */
export const LineAndLetterSpacing: Story = {
  args: { label: 'A tea house', defaultDiagram: samples.poster },
  play: inEnglish(plays.spreadLines),
};

/** Round corners in pixels, which stay the same at every size, and shadows with a color, a place and a soft edge. */
export const CornersAndShadows: Story = {
  args: { label: 'A sign-in card', defaultDiagram: samples.notes },
  play: inEnglish(plays.switchShadow),
};

/** Shapes as a hand draws them, and lines on which dashes, dots or rings show which way something goes. A button stops them. */
export const HandDrawnAndFlow: Story = {
  args: { label: 'From order to mail', defaultDiagram: samples.drawn },
  play: inEnglish(plays.stopFlow),
};

/** A process in BPMN. The panel on the right changes the sign of the chosen event, task or gateway. */
export const BpmnProcess: Story = {
  args: { label: 'An order', defaultDiagram: samples.process },
  play: inEnglish(plays.changeTask),
};

/** The devices of an office and the cables between them. The list has more of them under “Network”. */
export const OfficeNetwork: Story = {
  args: { label: 'The office', defaultDiagram: samples.office },
  play: inEnglish(plays.findServer),
};

/** Formulas in the texts, drawn by MathJax, which is loaded with the first page that has some. They are written as in draw.io. */
export const Formulas: Story = {
  args: { label: 'The area of a circle', defaultDiagram: samples.circle, formulas: mathjax },
  play: inEnglish(plays.turnFormulas),
};

/** The rules of the page color shapes and lines by their data: here a service that is down, and how busy the others are. */
export const StyleRules: Story = {
  args: { label: 'Services', defaultDiagram: samples.running },
  play: inEnglish(plays.changeRules),
};

/** A `*.flow.json` file. `screens` puts the real screens of the app into the shapes, and `screenList` lets the reader choose one. “Try the screens” goes from one to the next. */
export const ScreenFlow: Story = {
  args: {
    label: 'From shop to order',
    defaultDiagram: samples.shopFlow,
    screens: samples.screens,
    screenList: samples.screenList,
  },
  play: inEnglish(plays.tryScreens),
};

/** With `author`, people say what they think of a place in the drawing, answer each other, and settle it. The comments are saved in the file. */
export const Comments: Story = {
  args: {
    label: 'From shop to order',
    defaultDiagram: samples.reviewed,
    screens: samples.screens,
    author: 'Mika',
  },
  play: inEnglish(plays.settleComment),
};

/** In the dark theme the paper is dark, and each color stands out from it as much as before. `paper="white"` keeps it white. */
export const DarkPaper: Story = {
  args: { label: 'Prices', defaultDiagram: samples.prices },
  play: inEnglish(plays.turnPaper),
};
