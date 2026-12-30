/** @jsxImportSource #jsx */
import type { Meta, StoryObj } from '@soroe/soroe';
import { DiagramEditor, type DiagramEditorProps } from 'meguri/preact';

import { inEnglish } from '../texts/language';
import { plays } from './plays';
import { samples } from './samples';

const LOCKED = { control: false } as const;
/** `DiagramEditor` for designing the screens of an app. */
const meta: Meta<DiagramEditorProps> = {
  title: 'Diagrams/Design',
  component: DiagramEditor,
  args: { label: 'A shop', defaultDiagram: samples.columns },
  argTypes: { diagram: LOCKED, defaultDiagram: LOCKED, words: LOCKED },
};
export default meta;

type Story = StoryObj<DiagramEditorProps>;

/** A frame with twelve columns. What is moved or pulled in it lines up with them. Pictures and prints do not have them. */
export const ColumnGuides: Story = {
  play: inEnglish(plays.changeColumns),
};

/** Rulers along two edges, guide lines that are pulled out of them, and frames with rows and with squares. What is moved lines up with all of it. */
export const RulersAndGuides: Story = {
  args: { label: 'Guides', defaultDiagram: samples.guides },
  play: inEnglish(plays.addGuideLine),
};

/** Several cards at once: one gap between them, one text for all, and names that are counted. */
export const SeveralAtOnce: Story = {
  args: { label: 'Cards', defaultDiagram: samples.cards },
  play: inEnglish(plays.changeCards),
};

/** A picture made of forms is turned into shapes, which then grow with their lines and corners. */
export const ScaleWithLines: Story = {
  args: { label: 'Badges', defaultDiagram: samples.badges },
  play: inEnglish(plays.growBadge),
};

/** A star gets more corners in the panel, and then becomes the mask of a picture: that is seen only within its form. */
export const Masks: Story = {
  args: { label: 'Trip', defaultDiagram: samples.masked },
  play: inEnglish(plays.maskPicture),
};

/** Cards in a grid: all columns are equally wide, and the first card goes over two of them. The badge is in the frame and takes no part in that. The price and what is behind it stand on one line. */
export const GridOfCards: Story = {
  args: { label: 'Tea shop', defaultDiagram: samples.gridded },
  play: inEnglish(plays.layInGrid),
};

/** A component that says what its copies can change: their name, their badge, and the picture, which is a component of its own. A copy has a field for each in the panel. */
export const AskingCopies: Story = {
  args: { label: 'Teas', defaultDiagram: samples.asking },
  play: inEnglish(plays.answerCard),
};

/** One card for the day and one for the evening. The colors, the words and the badge go by styles, and each style has another value in the mode that the second card gets. */
export const Modes: Story = {
  args: { label: 'Breakfast', defaultDiagram: samples.moded },
  play: inEnglish(plays.turnToEvening),
};

/** Screens that belong together have a section around them. They move along with it, and a line to it leads to the screen that was seen last there, as a tab does. */
export const Sections: Story = {
  args: { label: 'Tea shop', defaultDiagram: samples.sectioned },
  play: inEnglish(plays.putSection),
};

/** An empty page offers the templates itself. “Prototype of an app” is a small shop whose screens can be tried at once. To join screens of your own, choose a button and take a screen from “A press leads to”. */
export const Prototype: Story = {
  args: { label: 'New app', defaultDiagram: samples.empty },
  // Letters this small come out a dot different now and then, on the same machine too
  parameters: { visual: { maxDiffPixels: 20 } },
  play: inEnglish(plays.beginPrototype),
};

/** Frames of different sizes on one page: papers, and pictures for the web. “Size of the frame” in the format panel has them by name, and the button below it swaps width and height. */
export const FrameSizes: Story = {
  args: { label: 'Tea fair', defaultDiagram: samples.framesOfSizes },
  play: inEnglish(plays.sizeFrame),
};

/** A video in a screen. While the drawing is edited it is a picture with a sign, and in “Try the screens” it plays, below what stands before it. */
export const Videos: Story = {
  args: { label: 'A match', defaultDiagram: samples.filmed },
  play: inEnglish(plays.playVideo),
};

/** Shapes that come one after the other by themselves. The timeline below the drawing has the time of each change; the screen plays them when it is tried, and a GIF shows them too. */
export const Timeline: Story = {
  args: { label: 'Welcome', defaultDiagram: samples.welcomed },
  play: inEnglish(plays.editTimes),
};

/** “Try the screens” moves as the finished app would: a line says whether the next screen fades in, pushes the last one away, or lies on it as a dialog does. */
export const ScreenMotion: Story = {
  args: { label: 'Orders', defaultDiagram: samples.phone },
  play: inEnglish(plays.askOnTop),
};

/** How the speed of a motion goes: one that is ready, or a curve or a spring of one's own. */
export const SpeedOfMotion: Story = {
  args: { label: 'Orders', defaultDiagram: samples.phone },
  play: inEnglish(plays.chooseSpring),
};

/** What has the same name on both screens moves to its new place: the small card grows into the page. “Try the screens” can begin with either of them, and shows them on a phone. */
export const MovingAlong: Story = {
  args: { label: 'Teas', defaultDiagram: samples.moving },
  play: inEnglish(plays.openRedTea),
};

/** Not everything begins with a press: a menu comes under the pointer, a price is there as long as its button is held, an order is pulled, and the thanks go by themselves after a while. */
export const Triggers: Story = {
  args: { label: 'Green tea', defaultDiagram: samples.hands },
  play: inEnglish(plays.pullToOrder),
};

/** The styles are the memory of the screens: a press adds to a number, shows a ribbon, and the same button leads elsewhere while the cart is empty. */
export const Remembering: Story = {
  args: { label: 'A cart', defaultDiagram: samples.cart },
  play: inEnglish(plays.orderTwo),
};

/** What a press gives a value can be a sum, and what has to be so for it a whole condition. */
export const WorkedOut: Story = {
  args: { label: 'A cart', defaultDiagram: samples.cart },
  play: inEnglish(plays.writeSum),
};

/** A frame that is a screen shows nothing beyond its edge: a row of cards that goes on, or a round form that is only half on it. */
export const CutOff: Story = {
  args: { label: 'A tea shop', defaultDiagram: samples.shelf },
  play: inEnglish(plays.cutShelf),
};

/** A frame that scrolls: its page goes up and down in “Try the screens”, and a row of cards in it sideways. What is beside the frame stays, and so does the round button in it. */
export const Scrolling: Story = {
  args: { label: 'A tea shop', defaultDiagram: samples.longPage },
  play: inEnglish(plays.scrollShop),
};

/** A color style with another color for the dark theme: green on white paper, and amber on dark. Switch the theme of the catalog to see it. */
export const ColorsForEachTheme: Story = {
  args: { label: 'A shop', defaultDiagram: samples.shop },
  play: inEnglish(plays.changeTheme),
};

/** Lengths with a name: the gaps, the padding and the corners of these cards go by two of them. Change one in the list of styles, and all cards change. */
export const NamedLengths: Story = {
  args: { label: 'Rooms', defaultDiagram: samples.rooms },
  play: inEnglish(plays.changeRoom),
};

/** Pictures to hand over: each shape says as what it is exported, such as a PNG in two sizes and an SVG. The File menu downloads all of them in one archive. */
export const Exports: Story = {
  args: { label: 'Signs', defaultDiagram: samples.signs },
  play: inEnglish(plays.addPicture),
};

/** With several shapes chosen, the format panel lists their colors. Changing one changes it in all of them. */
export const ColorsOfTheSelection: Story = {
  args: { label: 'Rooms', defaultDiagram: samples.rooms },
  play: inEnglish(plays.swapColor),
};

/** The way to a first button: press a shape in the list and type its text at once, type the code of its color, give that color a name, and make a component of it with the right button. */
export const FirstButton: Story = {
  args: { label: 'New screen', defaultDiagram: samples.empty },
  play: inEnglish(plays.startButton),
};

/** Screens of an app: frames with the size of a phone, a tablet or a computer from the list of shapes. A copy stands beside the first, and what is pressed in the list goes into the chosen one. */
export const FirstScreens: Story = {
  args: { label: 'New app', defaultDiagram: samples.empty },
  play: inEnglish(plays.layScreens),
};

/** A line from a screen to a dialog shows the dialog on top of the screen while the screens are tried. */
export const FirstDialog: Story = {
  args: { label: 'New app', defaultDiagram: samples.empty },
  play: inEnglish(plays.layDialog),
};

/** A phone on its side is low: the bar is short, and a panel opens beside the drawing instead of below it. */
export const OnItsSide: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: '734px', maxWidth: '100%', height: '300px' }}>
        <Story />
      </div>
    ),
  ],
  play: inEnglish(plays.showFormat),
};

/** With `catalogs`, the real components of a design system are listed with the shapes. In the drawing they are what they are in the app, and the panel sets their props and copies their code. */
export const CatalogComponents: Story = {
  args: {
    label: 'Order sent',
    defaultDiagram: samples.orderSent,
    catalogs: [samples.catalog],
  },
  play: inEnglish(plays.changePart),
};

/** Under “Assets” the reader opens more catalogs that Soroe or Storybook has built: by an address on the web, or as a folder or a ZIP from the computer. With `onCatalogFiles` the app takes the files and keeps them. Here it finds nothing in them. */
export const Assets: Story = {
  args: {
    label: 'Order sent',
    defaultDiagram: samples.orderSent,
    catalogs: [samples.catalog],
    defaultCatalogUrls: [],
    onCatalogFiles: () => Promise.resolve('noCatalog'),
  },
  play: inEnglish(plays.openAssets),
};

/** Dots or numbers before the lines of a text, also further in below a point. “Text” in the format panel makes a list of all lines. */
export const Lists: Story = {
  args: { label: 'Tea', defaultDiagram: samples.steps },
  play: inEnglish(plays.makeList),
};

/** Texts that are too long for their cards: in smaller letters, or cut after some lines. Below, one from edge to edge, and one in another case with waves under it. */
export const RoomForText: Story = {
  args: { label: 'Bus', defaultDiagram: samples.room },
  play: inEnglish(plays.giveLines),
};

/** Lines of like length in thin letters, paragraphs with an indent, an underline of its own, and figures of one width. The last card gets small capitals. */
export const FinerLetters: Story = {
  args: { label: 'Type', defaultDiagram: samples.setLetters },
  play: inEnglish(plays.giveForms),
};

/** Another font for a card. The button beside the list puts font files into the drawing, so that the letters are the same for whoever opens it. */
export const FontsOfTheDrawing: Story = {
  args: { label: 'Type', defaultDiagram: samples.setLetters },
  play: inEnglish(plays.openFonts),
};

/** What the format panel makes of a drawn line: a filled shape with the ends and the dashes of it. The leaf has grown on every side, and still goes by a few points. */
export const LinesAsShapes: Story = {
  args: { label: 'A leaf', defaultDiagram: samples.leaf },
  play: inEnglish(plays.formLine),
};

/** The handles of a gradient are on the drawing: its middle, how far it goes, and each of its colors. */
export const PulledGradient: Story = {
  args: { label: 'Paints', defaultDiagram: samples.paints },
  play: inEnglish(plays.pullSun),
};

/** Gradients in any number of colors and at any angle, and patterns, one over the other. The last shape gets a paint. */
export const GradientsAndPatterns: Story = {
  args: { label: 'Paints', defaultDiagram: samples.paints },
  play: inEnglish(plays.addPaint),
};

/** Pictures as paints: filling the shape, all of them, stretched, turned, side by side, and below a gradient. */
export const PicturesAsPaints: Story = {
  args: { label: 'Paints', defaultDiagram: samples.picturePaints },
  play: inEnglish(plays.showTiles),
};

/** Lines with gradients and patterns over their color, also in dashes, on one side of the edge or with a width for each side. */
export const PaintedLines: Story = {
  args: { label: 'Lines', defaultDiagram: samples.paintedLines },
  play: inEnglish(plays.paintLine),
};

/** Lines as from a hand: with ink, a pencil, a dry brush, chalk, spray or beads, thinner in some places, or wavering. */
export const LinesByHand: Story = {
  args: { label: 'Lines', defaultDiagram: samples.handLines },
  play: inEnglish(plays.brushLine),
};

/** Lines inside or outside of the edge, on one side only or with round dashes, and a radius for each corner. */
export const LinesAndCorners: Story = {
  args: { label: 'Lines', defaultDiagram: samples.borders },
  play: inEnglish(plays.changeBorder),
};

/** Cards that blur what lies behind them, evenly or more and more, a lens of glass, a rough edge and grain in three colors. The last card becomes glass. */
export const SeenThrough: Story = {
  args: { label: 'Glass', defaultDiagram: samples.seenThrough },
  play: inEnglish(plays.makeGlass),
};

/** Shadows of two colors, shadows inside, a blur, grain, and lights that mix. */
export const Effects: Story = {
  args: { label: 'Effects', defaultDiagram: samples.effects },
  play: inEnglish(plays.addEffect),
};
