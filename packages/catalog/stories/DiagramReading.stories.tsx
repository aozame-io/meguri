/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import {
  changeSteps,
  checkTables,
  checkText,
  makeDocument,
  putBack,
  renewInFolder,
} from './diagramReading';
import { folderInMemory } from './folderInMemory';
import { plays } from './plays';
import { guided } from './sampleActions';
import { lending, lendingLater } from './sampleDatabase';
import { reviewed } from './sampleFlow';
import { markdown, markdownLater } from './sampleMarkdown';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** `DiagramEditor` with `readOnly`: a drawing to read. It can be moved, zoomed, searched and downloaded, and its links work. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Reading',
  component: DiagramEditor,
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn, readOnly: true },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** A link can show and hide what has a tag. With `readOnly` it does so for the one who looks, and the drawing stays as it is. */
export const LinkActions: Story = {
  args: { label: 'A shop', defaultDiagram: samples.unfolding },
  play: inEnglish(plays.unfoldServer),
};

/** A link can do several things, one after the other: here it makes a way through the drawing stand out. The steps are in the format panel. */
export const LinkSteps: Story = {
  args: { label: 'An order', defaultDiagram: guided, readOnly: false },
  play: inEnglish(changeSteps),
};

/** A drawing to read: the panel has the size and the CSS of what is chosen. Hold Alt over another shape to see how far it is. */
export const MeasuresAndCss: Story = {
  args: { label: 'A card', defaultDiagram: samples.card },
  play: inEnglish(plays.readCard),
};

/** With `earlier`, the panel lists what is new, gone or changed since that state, and the drawing marks it. */
export const SinceAnEarlierState: Story = {
  args: { label: 'A week', defaultDiagram: samples.cards, earlier: samples.cardsBefore },
  play: inEnglish(plays.readChanges),
};

/** What an AI changed about a database, to check: each table is one item, with the columns that are new or gone, and how the others were. */
export const ChangedTables: Story = {
  args: { label: 'A lending library', defaultDiagram: lendingLater, earlier: lending },
  play: inEnglish(checkTables),
};

/** Each change in the list has a button that puts it back, and the others stay. */
export const PuttingOneChangeBack: Story = {
  args: {
    label: 'A lending library',
    defaultDiagram: lendingLater,
    earlier: lending,
    readOnly: false,
  },
  play: inEnglish(putBack),
};

/** A design, the decisions or the screens as a text of Markdown, made of the drawing. Made again later, it keeps what people wrote in it. */
export const DocumentOfADrawing: Story = {
  args: { label: 'From shop to order', defaultDiagram: reviewed, readOnly: false },
  play: inEnglish(makeDocument),
};

/** With `documentFolder`, the document is saved into a folder of the app. The next time the window finds it there, and what people wrote in it stays. */
export const DocumentInAFolder: Story = {
  args: {
    label: 'From shop to order',
    name: 'shop',
    defaultDiagram: reviewed,
    documentFolder: folderInMemory(),
    readOnly: false,
  },
  argTypes: { documentFolder: LOCKED },
  play: inEnglish(renewInFolder),
};

/** What an AI changed in a file of Markdown stands in the text itself: the words as they were and as they are. Each change can be put back. */
export const ChangedText: Story = {
  args: {
    label: 'How we ship',
    defaultDiagram: markdownLater,
    earlier: markdown,
    readOnly: false,
  },
  play: inEnglish(checkText),
};

/** For whoever builds it: the sign on the corner says that the form is ready, and a note and a distance stay on the drawing. */
export const NotesToBuild: Story = {
  args: { label: 'A form', defaultDiagram: samples.handed, readOnly: false },
  play: inEnglish(plays.readNotes),
};

/** A shape with a note has a sign on its corner, and a press on it opens the note. “On this page” lists the shapes that are used already. */
export const ReadingANote: Story = {
  args: { label: 'A form', defaultDiagram: samples.handed, readOnly: false },
  play: inEnglish(plays.readOneNote),
};

/** Comments are found by a word or by who wrote them. Who wrote one can put it in other words, and its sign goes where it is dragged. */
export const FindingComments: Story = {
  args: {
    label: 'From shop to order',
    defaultDiagram: samples.reviewed,
    screens: samples.screens,
    author: 'Mika',
  },
  play: inEnglish(plays.findComment),
};

/** Ctrl+Shift+C copies which part is chosen, with the ids of the file, to paste into the chat of an AI. “Comments” copies all that are open. */
export const PointingForAnAi: Story = {
  args: { file: 'docs/sign-in.megu' },
  play: inEnglish(plays.pointOut),
};

/** With `readOnly` the drawing can be moved, zoomed and downloaded, and not changed. */
export const ReadOnly: Story = {
  play: inEnglish(plays.findNoUndo),
};

/** While nothing of the drawing is in sight, a button leads back to it. */
export const BackToTheDrawing: Story = {
  play: inEnglish(plays.loseDrawing),
};

/** With `scenario`, one way through the screens stands out, and what it does not pass is drawn faintly. */
export const OneScenario: Story = {
  args: {
    label: 'From shop to order',
    defaultDiagram: samples.shopFlow,
    screens: samples.screens,
    scenario: 'typo',
  },
};

/** Ctrl+K finds a button or an item of a menu by a part of its name, and Enter does what it does. */
export const FindingActions: Story = {
  play: inEnglish(plays.findAction),
};

/** The list of a page with many things, narrowed down by name. What the found ones lie in stays. */
export const FindingInContents: Story = {
  args: { readOnly: false, label: 'Products', defaultDiagram: samples.products },
  play: inEnglish(plays.findEntry),
};
