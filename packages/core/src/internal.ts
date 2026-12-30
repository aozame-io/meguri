/**
 * What the editor (`meguri`) needs besides what everyone may use (`index.ts`). It changes without notice: the two are
 * released together, and each version of the editor asks for exactly its own version of this package.
 */
export { lettersMissing } from './cutting/letters';
export { fontRights } from './fontFile';
export { askFonts, canAskFonts, hasLocalFont, localFontFiles, localFonts } from './localFonts';
export { mark, svgText, tidy } from './canvas/marks';
export { catalogAddress } from './catalog/catalog';
export { copyName, filesInZip } from './catalog/copy';
export { codeOf, partWith } from './catalog/source';
export {
  catalogsIn,
  type FromCatalog,
  fromCatalog,
  partShape,
  propsOf,
  withProps,
  withStory,
} from './catalog/placed';
export { optionOf, takenBy } from './catalog/read';
export { fitsAddress, isNarrow } from './catalog/values';
export { measuring } from './draw/text';
export { UNDERLINE } from './draw/underlines';
export { soundAxes, soundForms } from './textFlow';
export { isScribed } from './written/scribe';
export { BPMN_SHAPES, GATEWAY_KINDS, type GatewayKind, paramsFor } from './editor/bpmnShapes';
export { componentsOf, type Listed } from './editor/components';
export type { AskKind } from './asks';
export type { TraitState } from './editor/traits';
export { WAITING } from './editor/waiting';
export { isComposing } from './editor/composing';
export { type EditorState, type ToolName } from './editor/editor';
export type { SeenAs } from './editor/editorState';
export { screenOf, withScreen } from './editor/screens';
export { partThings } from './iconSet';
export { isByRule, isNamed, knowLogos, logosNow } from './logos';
export { isBareKit, kitFrom, kitOnce, type KitState } from './editor/kits';
export { isFilled, type Body } from './body';
export { ordered, patched, removed, withLine, withLook, withText } from './editor/edits';
export { layersOf, movedToLayer, withLayer } from './editor/layers';
export {
  LONGEST_PASSAGE,
  PASSAGE_PLACES,
  PASSAGE_SIDES,
  PASSAGE_TIME,
  PASSAGES,
  soundTime,
  type PassagePlace,
} from './passage';
export {
  CHECKS,
  CUES,
  DEEDS,
  FILM_ACTS,
  LONGEST_FILM,
  LONGEST_WAIT,
  pressOf,
  SHORTEST_WAIT,
  soundMoment,
  soundWait,
  triggerFor,
  type CueName,
} from './trigger';
export {
  bounceEase,
  bounceOf,
  CURVE_REACH,
  curveEase,
  curveOf,
  type Ease,
  eased,
  NAMED_EASES,
  type NamedEase,
} from './ease';
export { termOfCheck, termShown, termTyped, workedOut } from './term';
export { watchPads } from './play/pads';
export { AWAY } from './textFlow';
export { MOST_COLUMNS, MOST_GAP } from './columns';
export { hasExports } from './draw/exports';
export { MOST_EXPORTS, soundExports } from './exported';
export {
  angleOf,
  canPaint,
  GAP,
  isBlend,
  MOST_PAINTS,
  MOST_STOPS,
  PAINT_FITS,
  PAINT_KINDS,
  TILE_OFFSETS,
  SIZE,
  soundPaints,
  type Paint,
  type PaintKind,
  type Stop,
} from './paint';
export { ALIKE, type Alike } from './editor/several';
export { anchorHome, withAnchor } from './editor/anchors';
export { canHold } from './editor/containers';
export { canRepeat, withRepeat, withTilt } from './editor/repeating';
export { FARTHEST_TILT, FLAT, type Tilt } from './tilt';
export { FARTHEST_REPEAT, MOST_REPEATS, type Repeat } from './repeat';
export { withColumns, withSquares } from './editor/frameColumns';
export { filmsFrom, leadsTo, leadTo, screensFrom } from './editor/leading';
export { isFrame } from './editor/frames';
export { framesOn, hasFrames } from './editor/frameSheets';
export { GUIDE_AXES, NO_GUIDES, withGuide, type GuideAxis } from './pageGuides';
export {
  canStack,
  sizingsFor,
  withGrid,
  withFloats,
  withLimit,
  withSizing,
  withStack,
  withWay,
} from './editor/stacks';
export { isForm } from './editor/kinds';
export { type LayoutName, layoutsHere, type LayoutSpace } from './editor/layouts';
export { laneOf, TIE } from './lines/ties';
export { type OrderName, ORDERS, type Ordering } from './ordering';
export { legendOf } from './editor/legend';
export { type AlignTo, type Axis } from './editor/lineUp';
export {
  FRAME,
  formNameOf,
  iconLook,
  iconParams,
  isRounded,
  isScreen,
  LANE_ON_SIDE,
  PLAIN_FRAME,
  SECTION,
  sizeOf,
} from './editor/newShapes';
export { offeredName } from './editor/moreShapes';
export { FILM_WAYS, type FilmWay } from './film';
export {
  clockOf,
  LONGEST_MOTION,
  MOTION_AGAIN,
  LINE_KINDS,
  LINE_WAYS,
  MOTION_KINDS,
  MOTION_WAYS,
  motionLike,
  type MotionAgain,
  type MotionKind,
  type MotionWay,
} from './motion';
export { FILMS, PICTURES } from './editor/pictures';
export { found } from './editor/search';
export { placedAt, turnedTo } from './editor/sizes';
export { decisionOf } from './comment';
export { DRAFT_PIN } from './editor/pins';
export { darkOf } from './draw/dark';
export type { Readable } from './contrast';
export { MOST_NUDGE, type Nudges, nudgeOf, nudgesFrom } from './editor/nudges';
export { partsAt } from './editor/styles';
export type { Stray } from './editor/strays';
export { type Change, type Difference } from './comparing';
export type { RowChange } from './comparingTables';
export { Color } from './brands';
export { type ColorWay, COLOR_WAYS } from './editor/colorWays';
export { type Tell, TELLS } from './handover';
export { ENTRANCES, pageAfter } from './entrance';
export { hasStyles, stylesFor } from './style';
export { MOST_HTML_WIDTH } from './draw/htmlKept';
export type { HtmlLeftOut, HtmlPicture } from './draw/htmlPicture';
export { pictureIn, picturesOf } from './editor/pictures';
export { type TableAxis } from './editor/tableEdits';
export { CELL_LINE_KINDS, type CellLines } from './editor/tableLines';
export {
  listsSeen,
  lookSeen,
  withTableList,
  withTableLook,
  withTableText,
} from './editor/tableLooks';
export {
  DATA_TABLE,
  ITEM_LIST,
  LANE_TABLE,
  stampOf,
  TITLED_TABLE,
  UML_CLASS,
} from './editor/templates';
export type { DatabaseProblem } from './database/checks';
export { type ColumnKey, COUNTS_UP } from './database/row';
export { databaseIn } from './database/tables';
export { showsOnlyTables } from './file/mermaid';
export { type SheetTitles, sheetOf } from './database/tableSheet';
export { DIALECTS, type Dialect, typeWord } from './database/types';
export { sqlOf } from './database/writeSql';
export { leftOutOf, tellsTables } from './written/written';
export { pagesInMarkdown, readMarkdown, rewrittenMarkdown } from './file/markdown';
export { hasJoins } from './explore/explorer';
export { WAYS } from './explore/joins';
export { tagsIn } from './about';
export { colorOf } from './file/color';
export { isDataName } from './file/about';
export { fontHostsFrom, fontsOf, loadFonts, onFonts, type WantedFont } from './draw/webFonts';
export { soundSource } from './textFlow';
export { HARDEST, sketchingFrom, WIDEST, type Sketching } from './editor/sketching';
export { stepsOf, toToggle, withSteps, type Step } from './file/actions';
export { targetOf, toPage } from './file/address';
export { routeFor } from './file/fresh';
export { ARROW_KEYS, arrowOf, DASHES, dashName, keyOfArrow } from './looks';
export { newId } from './id';
export { type Jump, JUMPS } from './jump';
export {
  type Flow,
  NO_ARROW,
  plain,
  richOf,
  SKETCH_FILLS,
  type SketchFill,
  TEXT_LOOK,
} from './model';
export { MOST_RULES, RULE_SIGNS } from './rule';
export { isBpmn, numberFor, wordIn, type WordOf, type WordParam } from './shapes/bpmnWords';
export { ink, type Params, type Part } from './shapes/form';
export { type Fit, NO_CROP } from './picture';
export { type Tone, TONE_WAYS, type ToneWay } from './tone';
export type { Sides } from './stack';
export { MOST_SHADE, SHADE } from './shade';
export {
  EFFECT_KINDS,
  EFFECTS,
  hasColor,
  MIXES,
  MOST_EFFECTS,
  soundEffects,
  type Effect,
  type EffectKind,
  type Mix,
} from './effects';
export { swapped, turnedOff, type Hideable } from './layered';
export type { Entry, Spot } from './editor/outline';
export { type Combine, COMBINES } from './shapes/knots';
export {
  BRUSHES,
  FARTHEST,
  MOST_WIDTHS,
  soundBorder,
  TIP,
  WIDEST_PART,
  type Border,
  type Brush,
} from './border';
export { cornerRadius, isRectangle, radiiOf, withRadii, withRadius } from './shapes/corners';
export { CORNER_SMOOTH, hasOwnRadii } from './shapes/form';
export { canRound, formOf, isBare, radiusOf } from './shapes/forms';
export { hasSideTitle, isLane, paramsOf, titleOf } from './shapes/lanes';
export { LEVER_NAMES, type Lever, type LeverName } from './shapes/lever';
export { leversOf, pulledTo } from './shapes/levers';
export { FEWEST_CORNERS, MOST_CORNERS, raysOf, withRays } from './shapes/rays';
export { closed, mapped, open, type Path, pathText, rounded } from './shapes/path';
export { around, familyOf, isOnLine } from './shapes/place';
export { isOneScreen, isOnScreen, isWholeScreen, startsOn } from './play/moves';
export { isPlayable } from './play/playable';
export { valuedIn, worthOf } from './play/values';
export { isFor } from './shapes/ruling';
export { CELL, isTable, TABLE } from './shapes/tables';
export { type Language, type Template, type TemplateKind } from './templates/template';
export { drawnAlone, drawnBy, nameOf, readTemplates, TEMPLATE_KINDS } from './templates/drawnAlone';
export {
  CHART_KINDS,
  chartCells,
  chartColor,
  coloredIn,
  numberIn,
  pastedCells,
  withCells,
  withChartColor,
} from './chart';
export { cellTextsOf } from './editor/cellTexts';
export type { PageRun, PageSpot } from './editor/pageFolders';
export { SLIDE_LAYOUTS } from './editor/slides';
export { type SlideSize, slideSizeOf } from './slide';
export { THEME_NAMES } from './theme';
export { isSmooth } from './shapes/knots';
export type { Side } from './canvas/gaps';
export { stepStamp } from './workflow/editing';
export { stepOf } from './workflow/workflow';
