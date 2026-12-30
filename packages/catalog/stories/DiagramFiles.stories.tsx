/** @jsxImportSource #jsx */
import { Button } from '@najimu/ui/preact';
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { drawTable, orderRows, paintCells } from './diagramCells';
import { drawBlock, readDocument, writeBlock } from './diagramDocument';
import { foldGroup } from './diagramGroups';
import { openSlowly, turnSheets } from './diagramSheets';
import { plays } from './plays';
import { sales } from './sampleCells';
import { contexts } from './sampleContexts';
import { gantt } from './sampleGantt';
import { bakery } from './sampleGliffy';
import { grouped } from './sampleGroups';
import { markdown, markdownUnread, mdx } from './sampleMarkdown';
import { boards, graphs, parts, systems } from './sampleMoreMermaid';
import { plant } from './samplePlant';
import { rules } from './sampleRules';
import { samples } from './samples';
import { onSheets } from './sampleSheets';

const LOCKED = { control: false } as const;
/** A drawing in `DiagramEditor` as a picture, on paper, and as the text of a file. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Files',
  component: DiagramEditor,
  args: { label: 'Sign-in flow', defaultDiagram: samples.signIn },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** “Export (PNG, SVG, HTML)…” in the File menu shows the picture before it is downloaded: its size, its margin, and what is behind it. */
export const PictureWithSettings: Story = {
  play: inEnglish(plays.makePicture),
};

/** An SVG can go by the screen of whoever opens it. The window shows both that it can become, and copies its code. The settings that few need are folded away. */
export const SvgForEveryScreen: Story = {
  play: inEnglish(plays.makeLiveSvg),
};

/** Screens can be exported as “HTML/CSS/JS”: a page of the web on which a press goes on to the next one, with code to build on. It works in the window already. */
export const ScreensAsCode: Story = {
  args: { label: 'Order tea', defaultDiagram: samples.phone },
  play: inEnglish(plays.buildScreens),
};

/** “Print or save as PDF…” asks for the paper, and shows how the drawing lies on it: on one sheet, or on many to be put together. */
export const OnPaper: Story = {
  play: inEnglish(plays.layOnPaper),
};

/** A page on sheets of A4, with another page behind it. “Paper and background” in the format panel, with nothing chosen, has both. It is printed on just these sheets. */
export const SheetsAndBackground: Story = {
  args: { label: 'A greenhouse', defaultDiagram: onSheets },
  play: inEnglish(turnSheets),
};

/** “When the page opens” in the format panel, with nothing chosen, has steps that go on by themselves while the page is presented. */
export const OpeningSlowly: Story = {
  args: { label: 'A greenhouse', defaultDiagram: onSheets },
  play: inEnglish(openSlowly),
};

/** Pages in groups, below the drawing. The menu of the page puts it in one, and a press on the name of a group folds it. */
export const PageGroups: Story = {
  args: { label: 'A shop', defaultDiagram: grouped },
  play: inEnglish(foldGroup),
};

/** A Mermaid flowchart with its text beside it: the drawing follows what is typed, and the text what is drawn. Comments and order stay. */
export const TextBeside: Story = {
  args: { label: 'An order', defaultDiagram: samples.mermaid },
  play: inEnglish(plays.writeBeside),
};

/** A file of Markdown is shown as it is read. Press a paragraph to write in it, right there. What is not touched stays in the file to the letter. */
export const FromMarkdown: Story = {
  args: { label: 'How we ship', defaultDiagram: markdown },
  play: inEnglish(writeBlock),
};

/** Each Mermaid diagram in a file of Markdown is a page, called as the heading above. What is drawn on it changes the text of the diagram. */
export const DiagramInMarkdown: Story = {
  args: { label: 'How we ship', defaultDiagram: markdown },
  play: inEnglish(drawBlock),
};

/** A Mermaid diagram with a line that cannot be read stays in the file as it is. Below it stands which line that is. Press the text to mend it, and it becomes a diagram. */
export const UnreadInMarkdown: Story = {
  args: { label: 'How we ship', defaultDiagram: markdownUnread },
};

/** A file of MDX is written in like one of Markdown. The code in it, such as the tags of components, is shown as it is written and never run. */
export const FromMdx: Story = {
  args: { label: 'Refunds', defaultDiagram: mdx },
  play: inEnglish(readDocument),
};

/** A file of CSV is a table to work in: with the keys of a spreadsheet, sums, an order and a filter. Rows that nobody changes stay in the file to the letter. */
export const FromCsv: Story = {
  args: { label: 'Sales of a week', defaultDiagram: sales },
  play: inEnglish(orderRows),
};

/** Numbers are seen as money or percents, and cells have colors and borders. A pull at the corner of the chosen cells goes on with them. */
export const LooksOfCells: Story = {
  args: { label: 'Sales of a week', defaultDiagram: sales },
  play: inEnglish(paintCells),
};

/** “Make a chart” over a table puts one on a page beside it. It follows the numbers, and leads back to them. */
export const ChartOfTable: Story = {
  args: { label: 'Sales of a week', defaultDiagram: sales },
  play: inEnglish(drawTable),
};

/** “Edit the whole document” in the File menu shows the text of a Markdown file as it is written and as it is read. A `mermaid` code block written there becomes a page. */
export const WholeDocument: Story = {
  args: { label: 'How we ship', defaultDiagram: markdown },
  play: inEnglish(plays.writeDocument),
};

/** “Edit the look as text…” in the menu of a shape shows its look as a `.drawio` file has it, for what the panel has no field for. */
export const LookAsText: Story = {
  play: inEnglish(plays.writeLook),
};

/** A `.drawio` file looks as it was drawn, also where the panel has no field for it: rules between the parts of a class, broad arrows, double lines, small pictures beside a text. */
export const FromDrawio: Story = {
  args: { label: 'Greenhouse', defaultDiagram: samples.foreign },
};

/** A file of Gliffy is opened with its shapes, colors, texts and lines, and they can be changed like all others. */
export const FromGliffy: Story = {
  args: { label: 'Bakery', defaultDiagram: bakery },
};

/** A `.puml` file of PlantUML, or its text pasted on the page, becomes shapes and lines. Lanes of an activity diagram stand side by side. */
export const FromPlantUml: Story = {
  args: { label: 'An order', defaultDiagram: plant },
};

/** A Gantt chart of Mermaid. Drag a bar to another day: the tasks that wait for it go with it, and the text gets the new date. Gray days are without work. */
export const FromGantt: Story = {
  args: { label: 'Opening the greenhouse', defaultDiagram: gantt },
};

/** A C4 diagram of Mermaid. Write on a box or drag it to another boundary, and the text says so. The second line of a box tells what it is, and what it is made with. */
export const FromC4: Story = {
  args: { label: 'A library', defaultDiagram: contexts },
};

/** Charts and boards of Mermaid: a pie, an XY chart, a quadrant chart, a timeline, a user journey and a Kanban board. Each follows its text, and the text follows what is changed there: a point that is dragged gets other numbers, and a card in another column belongs to that one. */
export const FromChartsAndBoards: Story = {
  args: { label: 'A year in the greenhouse', defaultDiagram: boards },
};

/** Mermaid diagrams whose text says where all stands: a git graph, an architecture, blocks, requirements and a Sankey diagram. Write on them, draw a line or drag a block, and the text says so. How wide a flow is comes from its number. */
export const FromGraphs: Story = {
  args: { label: 'Building a greenhouse', defaultDiagram: graphs },
};

/** Mermaid diagrams that show what something is made of: a packet, a radar, a treemap, a tree of files, sets, causes, a Cynefin and a Wardley map. Drag a dot of the radar or a part of the Wardley map, and its number changes. The sizes of a treemap come from its numbers. */
export const FromParts: Story = {
  args: { label: 'What a greenhouse needs', defaultDiagram: parts },
};

/** Mermaid diagrams of who does what: use cases, a swimlane diagram, the flow of an agent, and the newer way to write C4. What is moved from one frame to another is moved in the text too. */
export const FromSystems: Story = {
  args: { label: 'Who looks after the plants', defaultDiagram: systems },
};

/** Mermaid diagrams of rules, events, calls and data: event modeling, a grammar as a railroad diagram, ZenUML and YAML. The names of the events and the words of the rules can be changed in the drawing, all else in the text. ZenUML, JSON and YAML are only shown. */
export const FromRules: Story = {
  args: { label: 'The rules of a greenhouse', defaultDiagram: rules },
};

/** “Edit as XML…” in the File menu shows all pages as a `.drawio` file has them. What is changed there is taken as one step. */
export const AsXml: Story = {
  args: { label: 'Greenhouse', defaultDiagram: samples.foreign },
  play: inEnglish(plays.writeXml),
};

/** The name of the drawing and a button of the app in the bar of the editor, and an item of it in the File menu. So there is only one bar, as in a tool for design. */
export const OneBar: Story = {
  args: {
    barStart: <strong>Sign-in flow</strong>,
    barEnd: (
      <Button size="s" emphasis="strong">
        Share
      </Button>
    ),
    fileItems: [{ title: 'New', onClick: () => undefined }],
  },
  play: inEnglish(plays.openFileMenu),
};

/** A catalog that Soroe has built, the one of Najimu, opened by its address. Its components stand under “Assets”: a press puts the real one onto the page, and the panel sets its props. It needs a network, so the tests leave it out. */
export const ComponentsOfSoroe: Story = {
  tags: ['!test'],
  args: {
    label: 'New app',
    defaultDiagram: samples.empty,
    defaultCatalogUrls: ['https://aozame-io.github.io/najimu/catalog/'],
  },
};
