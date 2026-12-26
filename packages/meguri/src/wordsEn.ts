import { ABOUT_WORDS } from './aboutWords';
import { ARROW_NAMES } from './arrowWords';
import { ASK_WORDS } from './askWords';
import { BORDER_WORDS } from './borderWords';
/** The words of the editor in English (words.ts), also for a language that we do not have. */
import { BPMN_WORDS } from './bpmnWords';
import { CAST_WORDS } from './castWords';
import { CATALOG_WORDS } from './catalogWords';
import { CHART_WORDS } from './chartWords';
import { COMBINE_WORDS } from './combineWords';
import { COMMENT_WORDS } from './commentWords';
import { COMPONENT_WORDS } from './componentWords';
import { DOCUMENT_WORDS } from './documentWords';
import { EDGE_WORDS } from './edgeWords';
import { EFFECT_WORDS } from './effectWords';
import { EXPLORE_WORDS } from './exploreWords';
import { EXPORT_WORDS } from './exportWords';
import { FIND_WORDS } from './findWords';
import { FORM_WORDS } from './formWords';
import { FROM_TEMPLATE_WORDS } from './fromTemplateWords';
import { FROM_TEXT_WORDS } from './fromTextWords';
import { GUIDE_WORDS } from './guideWords';
import { INSPECT_WORDS } from './inspectWords';
import { KIND_WORDS } from './kindWords';
import { KIT_WORDS } from './kitWords';
import { LAYOUT_WORDS } from './layoutWords';
import { LINE_WORDS } from './lineWords';
import { MENU_WORDS } from './menuWords';
import { OUTLINE_WORDS } from './outlineWords';
import { PAINT_WORDS } from './paintWords';
import { PICTURE_LOOK_WORDS } from './pictureLookWords';
import { PICTURE_WORDS } from './pictureWords';
import { PLAY_WORDS } from './playWords';
import { PRESENT_WORDS } from './presentWords';
import { PRINT_WORDS } from './printWords';
import { RULE_WORDS } from './ruleWords';
import { SEVERAL_WORDS } from './severalWords';
import { SHAPE_NAMES, SHAPE_USES } from './shapeWordsEn';
import { SHEET_WORDS } from './sheetWords';
import { SLIDE_WORDS } from './slideWords';
import { STACK_WORDS } from './stackWords';
import { STYLE_WORDS } from './styleWords';
import { TABLE_WORDS } from './tableWords';
import { TAG_WORDS } from './tagWords';
import { TEXT_WORDS } from './textWords';
import { WAY_WORDS } from './wayWords';
import type { DiagramWords } from './words';
import { WORKFLOW_WORDS } from './workflowWords';

export const en: DiagramWords = {
  tools: 'Diagram tools',
  select: 'Select',
  hand: 'Move the view',
  line: 'Draw a line',
  undo: 'Undo',
  redo: 'Redo',
  remove: 'Delete',
  duplicate: 'Duplicate',
  arrange: 'Order and groups',
  forward: 'Bring forward',
  backward: 'Send backward',
  toFront: 'Bring to front',
  toBack: 'Send to back',
  group: 'Group',
  ungroup: 'Ungroup',
  lock: 'Lock',
  unlockAll: 'Unlock everything',
  lineUp: 'Line up',
  ...INSPECT_WORDS.en,
  ...KIT_WORDS.en,
  ...BORDER_WORDS.en,
  ...CAST_WORDS.en,
  ...SEVERAL_WORDS.en,
  ...GUIDE_WORDS.en,
  ...EXPORT_WORDS.en,
  ...PAINT_WORDS.en,
  ...FORM_WORDS.en,
  ...WAY_WORDS.en,
  ...PICTURE_WORDS.en,
  ...PICTURE_LOOK_WORDS.en,
  ...PRINT_WORDS.en,
  ...SHEET_WORDS.en,
  ...LAYOUT_WORDS.en,
  ...FIND_WORDS.en,
  ...KIND_WORDS.en,
  ...MENU_WORDS.en,
  ...PRESENT_WORDS.en,
  ...ABOUT_WORDS.en,
  ...BPMN_WORDS.en,
  ...CATALOG_WORDS.en,
  ...COMBINE_WORDS.en,
  ...CHART_WORDS.en,
  ...EDGE_WORDS.en,
  ...EFFECT_WORDS.en,
  ...DOCUMENT_WORDS.en,
  ...EXPLORE_WORDS.en,
  ...RULE_WORDS.en,
  ...SLIDE_WORDS.en,
  ...STACK_WORDS.en,
  ...STYLE_WORDS.en,
  ...TABLE_WORDS.en,
  ...TAG_WORDS.en,
  ...TEXT_WORDS.en,
  ...WORKFLOW_WORDS.en,
  ...FROM_TEMPLATE_WORDS.en,
  ...COMMENT_WORDS.en,
  ...ASK_WORDS.en,
  ...COMPONENT_WORDS.en,
  ...OUTLINE_WORDS.en,
  ...PLAY_WORDS.en,
  ...FROM_TEXT_WORDS.en,
  lineUps: {
    left: 'Align left edges',
    center: 'Align centers',
    right: 'Align right edges',
    top: 'Align top edges',
    middle: 'Align middles',
    bottom: 'Align bottom edges',
    'spread-x': 'Same gaps across',
    'spread-y': 'Same gaps down',
    'size-x': 'Same width',
    'size-y': 'Same height',
  },
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Show everything',
  actualSize: 'Zoom to 100%',
  map: 'Overview',
  search: 'Find a text',
  found: (at, count) => (count === 0 ? 'Nothing found' : `${at} of ${count}`),
  previous: 'Previous',
  next: 'Next',
  closeSearch: 'Close the search',
  file: 'File',
  open: 'Open…',
  save: 'Save',
  downloads: {
    json: 'Download .megu',
    drawio: 'Download .drawio',
    mmd: 'Download Mermaid (.mmd)',
    md: 'Download Markdown (.md)',
    flow: 'Download as .flow.json',
    png: 'Download PNG',
    svg: 'Download SVG',
    jpeg: 'Download JPEG',
    webp: 'Download WebP',
    gif: 'Download GIF',
    html: 'Download HTML with all pages',
    'drawio.png': 'Download PNG that can be edited (.drawio.png)',
    'drawio.svg': 'Download SVG that can be edited (.drawio.svg)',
    exports: 'Download all exports',
    pptx: 'Download PowerPoint (.pptx)',
  },
  shapes: 'Shapes',
  format: 'Format',
  canvas: 'Drawing',
  canvasHelp:
    'Enter chooses the first shape, Tab the next. Arrow keys move it, Enter edits its text, Alt+Shift+arrow adds a connected shape.',
  typing: 'Text',
  newText: 'Text',
  pages: 'Pages',
  addPage: 'Add a page',
  renamePage: 'Name of the page',
  removePage: 'Delete this page',
  pageName: (number) => `Page ${number}`,
  fill: 'Fill',
  stroke: 'Line',
  strokeWidth: 'Line width',
  dash: 'Dashes',
  dashes: { solid: 'Solid', dashed: 'Dashed', dotted: 'Dotted' },
  rounded: 'Rounded corners',
  shadow: 'Shadow',
  opacity: 'Opacity',
  look: 'Look',
  text: 'Text',
  align: 'Horizontal',
  aligns: { left: 'Left', center: 'Center', right: 'Right' },
  valign: 'Vertical',
  valigns: { top: 'Top', middle: 'Middle', bottom: 'Bottom' },
  place: 'Position and size',
  x: 'X',
  y: 'Y',
  width: 'Width',
  height: 'Height',
  rotation: 'Rotation',
  route: 'Route',
  ...LINE_WORDS.en,
  lineStart: 'Start',
  lineEnd: 'End',
  way: 'Way of the line',
  corner: (number) => `Corner ${number}`,
  addCorner: 'Add a corner',
  removeCorner: (number) => `Remove corner ${number}`,
  straighten: 'Let it find its own way',
  turnAround: 'Turn around',
  textAlong: 'Text along the line',
  textBeside: 'Text beside the line',
  page: 'Page',
  grid: 'Grid',
  gridSize: 'Grid size',
  formulas: 'Formulas',
  whitePaper: 'White paper in the dark theme',
  background: 'Background color',
  container: 'Container',
  isIn: 'Lies in',
  noContainer: 'None',
  containerName: (number) => `Container ${String(number)}`,
  holds: 'Holds shapes',
  fold: 'Fold',
  unfold: 'Unfold',
  titleAt: 'Title',
  titleSides: { top: 'On top', left: 'On the left' },
  titleSize: 'Title size',
  body: 'Inside',
  picture: 'Picture or video from a file',
  noFormulas: 'The formulas could not be loaded, so they are shown as they are written.',
  noPicture: 'That is no picture or video that can be shown here.',
  ownShapes: 'My shapes',
  keepShape: 'Keep what is chosen as a shape',
  ownShapeName: (number) => `Shape ${String(number)}`,
  removeShape: (name) => `Remove “${name}” from my shapes`,
  ownShapesMenu: 'More for my shapes',
  openLibrary: 'Open a library…',
  downloadLibrary: 'Download as a library',
  noOwnShapes: 'Choose something on the page to keep it here.',
  layers: 'Layers',
  layer: 'Layer',
  layerName: (number) => `Layer ${number}`,
  hideLayer: (name) => `Hide ${name}`,
  lockLayer: (name) => `Lock ${name}`,
  addLayer: 'Add a layer',
  removeLayer: 'Delete the marked layer',
  layerUp: 'Move the layer forward',
  layerDown: 'Move the layer backward',
  name: 'Name',
  swatches: 'Common colors',
  chosen: ({ name, text, at, count }) =>
    `${name}${text === '' ? '' : ` “${text}”`}, ${at} of ${count}`,
  chosenMany: (count) => `${count} selected`,
  nothingChosen: 'Nothing selected',
  connector: 'Line',
  otherShape: 'Shape',
  shapeNames: SHAPE_NAMES,
  shapeUses: SHAPE_USES,
  shapeKinds: {
    general: 'General',
    screens: 'Screens',
    containers: 'Containers',
    flowchart: 'Flowchart',
    uml: 'UML',
    bpmn: 'BPMN',
    network: 'Network',
    cloud: 'Cloud',
    cluster: 'Kubernetes',
    arrows: 'Arrows',
    entities: 'Entities and relations',
    signs: 'Figures and signs',
  },
  findShape: 'Find a shape',
  noShape: 'No shape goes by that name.',
  colorNames: {
    white: 'White',
    lightGray: 'Light gray',
    lightOrange: 'Light orange',
    lightYellow: 'Light yellow',
    lightGreen: 'Light green',
    lightBlue: 'Light blue',
    lightPurple: 'Light purple',
    lightRed: 'Light red',
    black: 'Black',
    gray: 'Gray',
    orange: 'Orange',
    yellow: 'Yellow',
    green: 'Green',
    blue: 'Blue',
    purple: 'Purple',
    red: 'Red',
  },
  arrowNames: ARROW_NAMES.en,
  tooOld:
    'This file is of an old form (.vsd, .ppt), or has a password. Save it as .vsdx in Visio or as .pptx in PowerPoint, and open that.',
  notOpened: 'This file could not be opened. It is damaged, or it is not a diagram.',
  tooNew:
    'This file was made by a later version of this editor. Load the page again, or ask for an update.',
  notInMermaid: 'There is nothing on this page that Mermaid has words for.',
  notMade: 'The picture could not be made. The page may be too large for this browser.',
};
