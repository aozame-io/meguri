/** @jsxImportSource #jsx */
import { aws } from '@meguri-dev/aws-icons';
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, DiagramView, type DiagramEditorProps, newDiagram } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { writeAround } from './diagramAlong';
import {
  beginWithSql,
  giveEntities,
  giveMeaning,
  giveDrizzle,
  giveSql,
  readInSql,
  referToMember,
  relateOnce,
} from './diagramDatabase';
import { answerInMongo, answerWithIndex } from './diagramDesigns';
import { drawScreen } from './diagramDrawn';
import { formLetters } from './diagramLetters';
import { drawLine } from './diagramLineMotion';
import { swapNumbered } from './diagramNumbers';
import { orderParts } from './diagramOrdering';
import { paintWay } from './diagramPaintedWays';
import { drawHtmlCard } from './diagramPictures';
import { leanBack, repeatPetal } from './diagramRepeats';
import {
  drawOnAws,
  findEntities,
  findStorage,
  lineCells,
  pullTail,
  seeLogos,
} from './diagramShapes';
import { inSoftColors } from './diagramSoft';
import { coverWithCherries } from './diagramTiles';
import { allForms } from './sampleAllForms';
import { badge } from './sampleAlong';
import { siteOnAws } from './sampleAws';
import { shopInCloud } from './sampleCloud';
import { lending } from './sampleDatabase';
import { empty, prices } from './sampleDiagram';
import { dynamoShop } from './sampleDynamo';
import { library } from './sampleEntities';
import { forms } from './sampleForms';
import { poster } from './sampleLetters';
import { journey } from './sampleLineMotion';
import { mongoShop } from './sampleMongo';
import { counted } from './sampleNumbers';
import { unordered } from './sampleOrdered';
import { paintedWays } from './samplePaintedWays';
import { repeats } from './sampleRepeats';
import { samples } from './samples';
import { signs } from './sampleSigns';
import { sketch } from './sampleSketch';
import { tiles } from './sampleTiles';
import { tilts } from './sampleTilts';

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

/** The text of a shape can go along its line, on either side of it, and the text of a line between shapes along that. */
export const WordsAlongALine: Story = {
  args: { label: 'Badge', defaultDiagram: badge },
  play: inEnglish(writeAround),
};

/** A line can draw itself from its start to its end, with its arrow at the tip. The outline of a shape can do the same. */
export const LineDrawsItself: Story = {
  args: { label: 'Journey', defaultDiagram: journey },
  play: inEnglish(drawLine),
};

/** “Make the letters a shape” in the format panel gives letters points that can be pulled. They look the same then where the font is missing. */
export const LettersAsShape: Story = {
  args: { label: 'Poster', defaultDiagram: poster },
  play: inEnglish(formLetters),
};

/** A paint of the kind “Another shape” covers a shape with another one of the page, again and again. “Choose on the drawing” waits for a press on it. */
export const ShapeAsPattern: Story = {
  args: { label: 'Cloth', defaultDiagram: tiles },
  play: inEnglish(coverWithCherries),
};

/** “Repeat” in the format panel draws a shape again and again, in rows or around a ring. Only the first one is there, and changing it changes them all. */
export const Repeating: Story = {
  args: { label: 'Poster', defaultDiagram: repeats },
  play: inEnglish(repeatPetal),
};

/** Lines between shapes with a gradient, which goes over the arrow too, or as from a hand: with chalk, or thinner at one end. “More about the line” has all of it. */
export const PaintedConnectors: Story = {
  args: { label: 'Ways', defaultDiagram: paintedWays },
  play: inEnglish(paintWay),
};

/** “3D” in the format panel turns a shape in space, with all that lies in it: back, sideways, and nearer. The small ball beside it rolls it by hand. */
export const TurnedInSpace: Story = {
  args: { label: 'Cards', defaultDiagram: tilts },
  play: inEnglish(leanBack),
};

/** The tool for frames: the format panel offers the sizes of phones and more, and a press draws the screen. What is drawn in it is a plain surface without a line, and the letters go on taking tools. */
export const DrawingAScreen: Story = {
  args: { label: 'New app', defaultDiagram: empty },
  play: inEnglish(drawScreen),
};

/** Entities with their attributes and relations, and a few signs. “Find a shape” brings up what is needed for a kind of diagram. */
export const EntitiesAndSigns: Story = { play: inEnglish(findEntities) };

/** Tables of a database. The format panel has the columns of the chosen one, with their types and keys, and what they refer to. “Export the tables (SQL, Drizzle)…” in the File menu writes them for PostgreSQL, MySQL or SQLite. */
export const DatabaseTables: Story = {
  args: { label: 'A lending library', defaultDiagram: lending },
  play: inEnglish(referToMember),
};

/** A line between two tables is about what it means, not how it looks: which column refers to which table, how many can belong to one, and what follows when that one is deleted. The signs at its ends follow. */
export const RelationOfTables: Story = {
  args: { label: 'A lending library', defaultDiagram: lending },
  play: inEnglish(relateOnce),
};

/** The SQL that tables were made of follows what is changed in them: “Edit the text” in the format panel shows it beside the drawing. What is typed there changes the tables, which stay where they are. */
export const TablesAndSql: Story = {
  args: { label: 'Made of SQL', defaultDiagram: newDiagram() },
  play: inEnglish(readInSql),
};

/** The same tables as a schema of Drizzle, in TypeScript: “Export the tables (SQL, Drizzle)…” in the File menu has it for PostgreSQL, MySQL and SQLite. A schema that is pasted on the page becomes tables. */
export const TablesAsDrizzle: Story = {
  args: { label: 'A lending library', defaultDiagram: lending },
  play: inEnglish(giveDrizzle),
};

/** Tables that were drawn by hand get their SQL too: “Edit as text” in the File menu, then “Make SQL of the tables”. A table that is added later comes into the SQL, wherever it stands. */
export const SqlOfDrawnTables: Story = {
  args: { label: 'A lending library', defaultDiagram: lending },
  play: inEnglish(giveSql),
};

/** Boxes and lines that were drawn freely become tables and relations: “Make a database table” in the format panel reads the first line of a box as the name and the others as columns. They can still be moved, and “Back to a free drawing” makes them what they were. */
export const MeaningOfADrawing: Story = {
  args: { label: 'Notes about a shop', defaultDiagram: sketch },
  play: inEnglish(giveMeaning),
};

/** The tables that came of a sketch, with their ER diagram as Mermaid beside them. “Edit as text” in the File menu has a button for it. The note stays outside. Both ways: what is typed comes into the drawing, and what is drawn into the text. */
export const ERDiagramOfASketch: Story = {
  args: { label: 'Notes about a shop', defaultDiagram: sketch },
  play: inEnglish(giveEntities),
};

/** “Edit as text” in the File menu on a page with nothing on it: the button there takes a text to begin with, and the drawing has it beside it from then on. SQL that is only half typed is no mistake. The panel says at which line it breaks off, and the drawing waits. */
export const BeginWithAText: Story = {
  args: { label: 'New drawing', defaultDiagram: newDiagram() },
  play: inEnglish(beginWithSql),
};

/** A design for DynamoDB begins with what is asked of it. Each access pattern has a line to the key or the index that answers it, and a red one where the whole table would be read (Scan). An index is added here, and the line follows. “Export the DynamoDB design…” in the File menu writes CloudFormation. */
export const DesignForDynamoDB: Story = {
  args: { label: 'A shop in one table', defaultDiagram: dynamoShop },
  play: inEnglish(answerWithIndex),
};

/** A design for MongoDB. Each access pattern has a line to the index that answers it, and a red one where the whole collection would be read (`COLLSCAN`). Grey lines show which collection a field refers to. An index is added here, and the line changes. */
export const DesignForMongoDB: Story = {
  args: { label: 'A shop in two collections', defaultDiagram: mongoShop },
  play: inEnglish(answerInMongo),
};

/** Shapes with measures of their own. Choose one, and pull a small diamond to change its form, or type the measure under “Details of the form”. */
export const DetailsOfTheForm: Story = {
  args: { label: 'Forms', defaultDiagram: forms },
  play: inEnglish(pullTail),
};

/** A table with a line only below it. The buttons under “Table” draw and remove the lines of the chosen cells, or of all with the whole table chosen. */
export const LinesOfCells: Story = {
  args: { label: 'Prices', defaultDiagram: prices },
  play: inEnglish(lineCells),
};

/** What runs in a cloud and in a cluster, with pictures that belong to no provider. The list finds them by the names of services too. */
export const CloudServices: Story = {
  args: { label: 'A shop', defaultDiagram: shopInCloud },
  play: inEnglish(findStorage),
};

/** An architecture with the logos and the groups of AWS. Put them on the page from “AWS” in the list, or look for a service by its name. They are loaded when they are needed first. */
export const LogosOfAws: Story = {
  args: { label: 'An architecture', defaultDiagram: newDiagram(), iconSets: [aws] },
  play: inEnglish(drawOnAws),
};

/** An architecture from draw.io: its icons of AWS are drawn with the logos of AWS. Lambda, which someone made red, and QuickSight, which has no logo by that name, keep our own pictures. */
export const AwsInFiles: Story = {
  args: { label: 'An architecture', defaultDiagram: siteOnAws, iconSets: [aws] },
  play: inEnglish(seeLogos),
};

/** Text in lines that go down: Japanese and Chinese letters stand upright, and Latin letters and brackets lie on their side. The lines begin at the right, or at the left. Arabic and Hebrew go from the right to the left. */
export const WaysToWrite: Story = {
  args: { label: 'Signs', defaultDiagram: signs },
};

/** Labels that count the shapes and the lines, for a text that explains them. Two chosen shapes change places by a button. */
export const NumbersOnShapes: Story = {
  args: { label: 'An order', defaultDiagram: counted },
  play: inEnglish(swapNumbered),
};

/** A container that finds places for what lies in it by the lines, and is as large as that asks for. */
export const ArrangingContainer: Story = {
  args: { label: 'Parts of an app', defaultDiagram: unordered },
  play: inEnglish(orderParts),
};

/** Every form that a shape can have, with the signs of BPMN. A form that changes is seen here. */
export const AllForms: Story = {
  render: () => <DiagramView label="All forms" diagram={allForms} />,
};

/** HTML on the page as a picture of how it looks. It keeps its HTML, so it can be changed and drawn again. */
export const PictureOfHtml: Story = {
  args: { label: 'A card' },
  play: inEnglish(drawHtmlCard),
};

/** Soft colors by what a shape stands for: a step, a choice, a place where things are kept. The panel of the page turns them off and on, and colors that somebody chose stay. */
export const SoftColors: Story = {
  args: { label: 'From a text', defaultDiagram: samples.fromText, softColors: true },
  play: inEnglish(inSoftColors),
};
