/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { CellsScreenProps } from './cellsScreen';
import { DocumentScreen, type DocumentScreenProps } from './documentScreen';
import { useLater } from './useLater';

/** Most drawings have no table for a page. */
const screen = () => import('./cellsScreen');
function Cells(props: CellsScreenProps) {
  const parts = useLater(screen);
  // Another one for each page: what is chosen and filtered belongs to it
  return parts === undefined ? null : <parts.CellsScreen key={props.page.id} {...props} />;
}

/** What is shown over the drawing then. That stays behind it, with all that can be undone. */
export function Cover({ view, ...given }: DocumentScreenProps) {
  if (view.isRead) return <DocumentScreen {...given} view={view} />;
  const page = given.stage.editor.drawn();
  return page.cells === undefined ? null : <Cells {...given} page={page} />;
}
