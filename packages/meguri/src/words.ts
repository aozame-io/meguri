import type { Language } from '@meguri-dev/core/internal';

import type { AboutWords } from './aboutWords';
import type { AlignIconName } from './alignIcon';
import type { BorderWords } from './borderWords';
import type { BpmnWords } from './bpmnWords';
import type { CastWords } from './castWords';
import type { CatalogWords } from './catalogWords';
import type { ChartWords } from './chartWords';
import type { CombineWords } from './combineWords';
import type { CommentWords } from './commentWords';
import type { ComponentWords } from './componentWords';
import type { DocumentWords } from './documentWords';
import type { DownloadKind } from './downloads';
import type { EdgeWords } from './edgeWords';
import type { EffectWords } from './effectWords';
import type { ExploreWords } from './exploreWords';
import type { ExportWords } from './exportWords';
import type { FindWords } from './findWords';
import type { FormWords } from './formWords';
import type { FromTemplateWords } from './fromTemplateWords';
import type { FromTextWords } from './fromTextWords';
import type { GuideWords } from './guideWords';
import type { InspectWords } from './inspectWords';
import type { KindWords } from './kindWords';
import type { KitWords } from './kitWords';
import type { LayoutWords } from './layoutWords';
import type { LineWords } from './lineWords';
import type { MenuWords } from './menuWords';
import type { OutlineWords } from './outlineWords';
import type { PaintWords } from './paintWords';
import type { PictureLookWords } from './pictureLookWords';
import type { PictureWords } from './pictureWords';
import type { PlayWords } from './playWords';
import type { PresentWords } from './presentWords';
import type { PrintWords } from './printWords';
import type { RuleWords } from './ruleWords';
import type { SeveralWords } from './severalWords';
/** The words of the editor. `words` of the editor replaces any of them. */
import type { ShapeKind } from './shapeKinds';
import type { SheetWords } from './sheetWords';
import type { SlideWords } from './slideWords';
import type { StackWords } from './stackWords';
import type { StyleWords } from './styleWords';
import type { ColorName, Offers } from './swatches';
import type { TableWords } from './tableWords';
import type { TagWords } from './tagWords';
import type { TextWords } from './textWords';
import type { WayWords } from './wayWords';
import { en } from './wordsEn';
import { ja } from './wordsJa';
import { zh } from './wordsZh';
import type { WorkflowWords } from './workflowWords';

/** The names of the shapes in the list, by the name of the form. */
export type ShapeWords = Readonly<Record<string, string>>;
/** The names of what can stand at the end of a line. */
type ArrowWords = Readonly<Record<string, string>>;

export type DiagramWords = AboutWords &
  BpmnWords &
  CatalogWords &
  CommentWords &
  ComponentWords &
  CombineWords &
  DocumentWords &
  ChartWords &
  EdgeWords &
  EffectWords &
  ExploreWords &
  BorderWords &
  CastWords &
  SeveralWords &
  GuideWords &
  ExportWords &
  PaintWords &
  FormWords &
  FromTemplateWords &
  FromTextWords &
  InspectWords &
  KitWords &
  LineWords &
  WayWords &
  PictureWords &
  PictureLookWords &
  PrintWords &
  SheetWords &
  LayoutWords &
  FindWords &
  KindWords &
  MenuWords &
  OutlineWords &
  PresentWords &
  PlayWords &
  RuleWords &
  SlideWords &
  StackWords &
  StyleWords &
  TableWords &
  TagWords &
  TextWords &
  WorkflowWords & {
    /** No words: the colors and fonts of the app. They are here since each field that offers them has the words. */
    offers?: Offers;
    /** The name of the bar of buttons. */
    tools: string;
    select: string;
    hand: string;
    line: string;
    undo: string;
    redo: string;
    remove: string;
    duplicate: string;
    /** The menu that puts things before or behind others. */
    arrange: string;
    forward: string;
    backward: string;
    toFront: string;
    toBack: string;
    group: string;
    ungroup: string;
    lock: string;
    unlockAll: string;
    /** The title over the buttons that align, and each of them. */
    lineUp: string;
    lineUps: Readonly<Record<AlignIconName, string>>;
    zoomIn: string;
    zoomOut: string;
    fit: string;
    /** The button with the scale on it, which goes back to 100%. */
    actualSize: string;
    map: string;
    search: string;
    /** Which of the found ones is shown; 0 of 0 when there is none. */
    found: (at: number, count: number) => string;
    previous: string;
    next: string;
    closeSearch: string;
    file: string;
    open: string;
    save: string;
    /** By what comes out: the drawing, a picture of the page, or a picture that carries the drawing. */
    downloads: Readonly<Record<DownloadKind, string>>;
    /** The name of the list of shapes, and of the button that shows it. */
    shapes: string;
    /** The name of the panel with the look, and of the button that shows it. */
    format: string;
    /** The name of the drawing itself for screen readers, before what is chosen. */
    canvas: string;
    /** Said once when the keyboard comes to the drawing. */
    canvasHelp: string;
    typing: string;
    newText: string;
    pages: string;
    addPage: string;
    renamePage: string;
    removePage: string;
    pageName: (number: number) => string;
    fill: string;
    stroke: string;
    strokeWidth: string;
    dash: string;
    dashes: { solid: string; dashed: string; dotted: string };
    rounded: string;
    shadow: string;
    opacity: string;
    look: string;
    text: string;
    align: string;
    aligns: { left: string; center: string; right: string };
    valign: string;
    valigns: { top: string; middle: string; bottom: string };
    place: string;
    x: string;
    y: string;
    width: string;
    height: string;
    rotation: string;
    route: string;
    lineStart: string;
    lineEnd: string;
    way: string;
    corner: (number: number) => string;
    addCorner: string;
    removeCorner: (number: number) => string;
    straighten: string;
    turnAround: string;
    textAlong: string;
    textBeside: string;
    page: string;
    grid: string;
    gridSize: string;
    background: string;
    /** The check mark that keeps the paper white in the dark theme. */
    whitePaper: string;
    /** Whether the formulas on the page are drawn. */
    formulas: string;
    /** The title over what is about shapes that hold others. */
    container: string;
    /** Before the name of the container that the chosen shapes are in. */
    isIn: string;
    noContainer: string;
    /** What a container without a title is called. */
    containerName: (number: number) => string;
    /** Whether shapes can be put into this one. */
    holds: string;
    fold: string;
    unfold: string;
    /** Where the title of a container is. */
    titleAt: string;
    titleSides: { top: string; left: string };
    titleSize: string;
    /** The color below the title. */
    body: string;
    picture: string;
    /** None of the files that were pasted or let go is a picture. */
    noPicture: string;
    noFormulas: string;
    ownShapes: string;
    keepShape: string;
    /** What a shape of one's own without a text is called. */
    ownShapeName: (number: number) => string;
    removeShape: (name: string) => string;
    ownShapesMenu: string;
    openLibrary: string;
    downloadLibrary: string;
    /** In place of the list while there are none. */
    noOwnShapes: string;
    layers: string;
    layer: string;
    /** What a layer without a name is called. */
    layerName: (number: number) => string;
    hideLayer: (name: string) => string;
    lockLayer: (name: string) => string;
    addLayer: string;
    removeLayer: string;
    layerUp: string;
    layerDown: string;
    name: string;
    swatches: string;
    /** What is chosen: `Rectangle “Login”, 2 of 5`. */
    chosen: (what: { name: string; text: string; at: number; count: number }) => string;
    chosenMany: (count: number) => string;
    nothingChosen: string;
    connector: string;
    otherShape: string;
    shapeNames: ShapeWords;
    /** Other words that a shape is found by, such as what it stands for. */
    shapeUses: ShapeWords;
    /** The titles in the list of shapes. */
    shapeKinds: Readonly<Record<ShapeKind, string>>;
    /** The field to look for a shape in, and what stands there when there is none. */
    findShape: string;
    noShape: string;
    colorNames: Readonly<Record<ColorName, string>>;
    arrowNames: ArrowWords;
    /** The chosen file could not be read. */
    notOpened: string;
    /** It was made by a later version of the editor. */
    tooNew: string;
    /** It is of a Visio from before 2013. */
    tooOld: string;
    /** The browser made no picture of the page. */
    /** Nothing on the page can be written as a Mermaid file. */
    notInMermaid: string;
    notMade: string;
  };

/** Words of the app's own: any of ours, and any of those in a group. */
export type DiagramOwnWords = {
  readonly [Key in keyof Omit<DiagramWords, 'offers'>]?: Key extends
    | 'shapeNames'
    | 'shapeUses'
    | 'arrowNames'
    ? DiagramWords[Key]
    : DiagramWords[Key] extends Readonly<Record<string, string>>
      ? Partial<DiagramWords[Key]>
      : DiagramWords[Key];
};

const KNOWN = { en, ja, zh } as const;
/** Of the languages that there are words for, the one of a locale such as `ja-JP`. */
export function languageOf(locale: string): Language {
  const language = locale.split('-')[0]?.toLowerCase();
  return language === 'ja' || language === 'zh' ? language : 'en';
}

/** The words for a locale such as `ja-JP`, with the app's own in place of ours. English for what we do not know. */
export function wordsOf(locale: string, own: DiagramOwnWords | undefined): DiagramWords {
  const words = KNOWN[languageOf(locale)];
  if (own === undefined) return words;
  // A group of words, such as the names of the shapes, may have some of its own too
  const merged = Object.entries({ ...words, ...own }).map(([name, value]) => {
    const group: unknown = Object.entries(words).find(([key]) => key === name)?.[1];
    const isGroup = typeof value === 'object' && typeof group === 'object';
    return [name, isGroup ? { ...group, ...value } : value] as const;
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same names as in the words, each with the same kind of value
  return Object.fromEntries(merged) as DiagramWords;
}
