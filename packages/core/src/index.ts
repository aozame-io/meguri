/**
 * The part of meguri that knows no framework and no design system: drawings and their files, pictures of them, drawings
 * from a text, and the drawing on the screen.
 */
export { freshId } from './id';
export { Color, CommentId, ModeId, NO_THING, PageId, StyleId, sure, ThingId } from './brands';
export { withoutMark, wordsIn } from './file/letters';
export { isRaw, jsonIn, type Raw } from './loose';
export { MOST } from './outside';
export type { ScreenPictures } from './draw/standIns';
export { drawSvg, type SvgOptions } from './draw/svg';
export type { Formula, FormulaKind, Formulas } from './draw/formulas';
export { type CutFonts, cutFonts } from './cutting/cutting';
export { type Font, guessed, type Measure } from './draw/text';
export { fontFamily, type FontFile, fontFrom, fontTable, withFonts } from './fontFile';
export { drawReact, type ReactOptions } from './draw/react';
export { drawHtml, type HtmlOptions } from './draw/html';
export { buildSite } from './site/build';
export type { Site, SiteOptions } from './site/site';
export { siteFiles, siteInOne } from './site/files';
export { drawGif, type GifPictureOptions } from './draw/moving';
export { drawVideo, videoKinds, type VideoKind, type VideoOptions } from './draw/video';
export { drawPicture, type PictureOptions } from './draw/picture';
export { drawPng, type Painter, type PngOptions } from './draw/png';
export { drawPptx, type PptxOptions } from './pptx/pptx';
export { drawXlsx, type SheetCell, type SheetTable } from './xlsx/xlsx';
export { archiveOf, drawExports, type ExportedFile, type ExportOptions } from './draw/exports';
export type { Exported } from './exported';
export { diagramFromText, type FromTextOptions } from './written/fromText';
export { formNames } from './shapes/forms';
export { checkFile, findingsIn, type Checked, type Finding } from './checking/check';
export { type Change, changesFrom } from './comparing';
export { mergedWith, type Merged } from './merging';
export { DiagramError } from './file/error';
export { DIAGRAM_FILES, formatOf, OPENED_FILES, readDiagram, writeDiagram } from './file/open';
export { writeMermaid, type MermaidOptions } from './file/mermaid';
export { followsText, isTold, withTold, writeTold } from './file/told';
export type { ColumnKey } from './database/row';
export {
  type Column as DataColumn,
  type Database,
  databaseOf,
  type DataTable,
  type Reference,
} from './database/tables';
export { writeSqlChanges } from './database/sqlChanges';
export { type SqlOptions, writeSql } from './database/writeSql';
export {
  documentFrom,
  documentKindsOf,
  documentParts,
  isDrawnDocument,
  DOCUMENT_KINDS,
  type DocumentKind,
  type DocumentOptions,
  type DrawnDocument,
} from './documents/document';
export { changeTables, type TableChanges } from './editor/changeTables';
export { readDrawio } from './file/read';
export { readLibrary, writeLibrary, type OwnShape } from './file/library';
export { writeDrawio } from './file/write';
export {
  newDiagram,
  type About,
  type Arrow,
  type Datum,
  type Diagram,
  type DiagramFormat,
  type End,
  type Layer,
  type Line,
  type Look,
  type Page,
  type RichText,
  type Run,
  type Shape,
  type TextLook,
  type Thing,
} from './model';
export type { Component, Trait } from './component';
export type { Columns, Scrolls } from './columns';
export type { PageGuides } from './pageGuides';
export type { Comment, CommentPlace, Remark, Standing } from './comment';
export { STANDINGS } from './comment';
export { decisions, openComments, type PointOptions, pointTo } from './pointing';
export type { Kit, KitSource } from './kit';
export { partThings } from './iconSet';
export type { IconSet, Planned, SetFrame, SetIcon, SetPart, SetPlan } from './iconSet';
export type { Motion, MotionKey } from './motion';
export type { Passage } from './passage';
export type { Check, Compared, Deed, FilmAct, Setting, Trigger, Worth } from './trigger';
export type { MatchRule, Rule, RuleSign, ScaleRule } from './rule';
export type { Anchor, Anchors, Sizing, Stack } from './stack';
export type {
  ColorStyle,
  LengthStyle,
  Mode,
  Styled,
  Styles,
  SwitchStyle,
  TextStyle,
  WordStyle,
} from './style';
export type { Commands } from './editor/commands';
export type { Stamp } from './editor/softening';
export type { Editor } from './editor/editor';
export type { Pin, PinOptions } from './editor/pins';
export type { ScreenAsk, Screens } from './editor/screens';
export { openCatalog } from './catalog/catalog';
export { type CatalogCopy, copyOf, openCopy } from './catalog/copy';
export type { CatalogFiles } from './catalog/copyFiles';
export {
  type Catalog,
  CatalogError,
  type CatalogFrame,
  type CatalogProblem,
} from './catalog/source';
export type {
  CatalogPart,
  CatalogProp,
  CatalogStory,
  PartDetails,
  StoryFacts,
} from './catalog/read';
export type { Props, PropValue } from './catalog/values';
export type { Move } from './play/moves';
export { scenariosOf, type Scenario } from './play/scenarios';
export { createPlayer, type Player, type PlayerOptions } from './play/player';
export { createPresenter, type Presenter, type PresenterOptions } from './play/presenter';
export { createExplorer, type Explorer, type ExplorerOptions } from './explore/explorer';
export type { Way } from './explore/joins';
export { type MenuAsked } from './editor/doubleClick';
export { createStage } from './editor/stage';
export type { Stage, StageOptions } from './editor/stageOptions';
export type { Cells } from './cells/cells';
export type { Chart, ChartKind, ChartRow } from './chart';
export { diagramFromChart, type FromChartOptions } from './charted';
export { hasSlides, type SlideLayout } from './editor/slides';
export { THEMES, type SlideTheme, type ThemeColor, type ThemeFonts, type ThemeName } from './theme';
export type { Entrance } from './entrance';
export { SLIDE_SIZES, type Slide, type Slot } from './slide';
export type { GridLook, StepChange } from './workflow/editing';
export { type StepState, type StepStates, withStates } from './workflow/states';
export {
  diagramFromForm,
  formOf,
  type Form,
  type FormDraft,
  type FormField,
  type FromFormOptions,
} from './form/form';
export { diagramFromWorkflow, type FromWorkflowOptions, type WorkflowDraft } from './workflow/made';
export {
  workflowOf,
  type StepData,
  type StepKind,
  type Workflow,
  type WorkflowLine,
  type WorkflowProblem,
  type WorkflowRules,
  type WorkflowStep,
} from './workflow/workflow';
