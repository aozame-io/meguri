/**
 * What the editor (`meguri`) loads when it is asked for: what plays, exports, and sets what few drawings have. Only its files that
 * are loaded with `import()` take something from here. What they took from `index.ts` or `internal.ts`, a bundler would put
 * into what every page starts with. As `internal.ts`, it changes without notice.
 */
export * as dynamo from './dynamo/all';
export {
  documentFrom,
  documentKindOf,
  documentKindsOf,
  documentTextIn,
  isDrawnDocument,
  type DocumentKind,
} from './documents/document';
export { withCellsDrawn } from './cells/drawing';
export { drizzleOf } from './drizzle/write';
export { drawExports } from './draw/exports';
export { drawHtml } from './draw/html';
export { drawGif } from './draw/moving';
export { drawVideo, videoKinds } from './draw/video';
export { createExplorer } from './explore/explorer';
export { createPlayer } from './play/player';
export { createPresenter } from './play/presenter';
export { askFonts, canAskFonts, hasLocalFont, localFontFiles, localFonts } from './localFonts';
export { termOfCheck, termShown, termTyped, workedOut } from './term';
export { watchPads } from './play/pads';
export { withColumns, withSquares } from './editor/frameColumns';
export { filmsFrom, leadsTo, leadTo, screensFrom } from './editor/leading';
export { legendOf } from './editor/legend';
export { looseOn } from './play/loose';
export { nameOf as nameOfScreen } from './play/moves';
export { saidBy, saying } from './play/saying';
export { valuedIn, worthOf } from './play/values';
export {
  changesOf,
  columnName,
  isFormula,
  NO_CELLS,
  spotName,
  textAt,
  trimmed,
  widthOf,
  withTexts,
  type CellAxis,
  type Changes,
  type Span,
  type Spot,
} from './cells/cells';
export {
  bodyOf,
  leftBy,
  sorted,
  summed,
  TOTALS,
  totalsFor,
  type Filters,
  type Total,
} from './cells/arranging';
export { amountIn, amountText } from './cells/amount';
export { CARRIED_KIND, carriedIn } from './cells/carried';
export { harmless } from './cells/csvFile';
export {
  copiedTo,
  placeAfterAdding,
  placeAfterRemoving,
  withFreshLines,
  withoutOldLines,
} from './cells/formula';
export { hasNumbers, withChart, withTable } from './cells/linking';
export { isWrong } from './cells/values';
export { worthsOf, type Worths } from './cells/worth';
