/**
 * An editor for diagrams in the look of Najimu, for Preact, React and hono/jsx, with files of its own and `.drawio`
 * files. One source; `build.ts` compiles it for each.
 */
export { DiagramEditor } from './diagramEditor';
export type { DiagramEditorProps } from './diagramEditorProps';
export { DiagramStyles, type DiagramStylesProps } from './diagramStyles';
export {
  type About,
  type Arrow,
  type Datum,
  type Diagram,
  DIAGRAM_FILES,
  DiagramError,
  type DiagramFormat,
  diagramFromText,
  drawPng,
  drawSvg,
  type End,
  type Font,
  formatOf,
  type Formula,
  type FormulaKind,
  type Formulas,
  type FromTextOptions,
  type Kit,
  type KitSource,
  type Layer,
  type Line,
  type Look,
  type MatchRule,
  type Measure,
  newDiagram,
  type OwnShape,
  type Page,
  type Painter,
  type PngOptions,
  readDiagram,
  readDrawio,
  readLibrary,
  type RichText,
  type Rule,
  type RuleSign,
  type Run,
  type ScaleRule,
  type Comment,
  type Remark,
  type Screens,
  type Shape,
  type SvgOptions,
  type TextLook,
  type Thing,
  writeDiagram,
  writeDrawio,
  writeLibrary,
} from '@meguri-dev/core';

export { saveFile } from './save';
export type { ScreenChoice } from './screenPart';
export type { DiagramOwnWords, DiagramWords } from './words';
