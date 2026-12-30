/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { useId } from '#jsx';
import { SegmentedControl } from '#najimu-ui';

import type { DocumentCompareProps } from './documentCompare';
import type { DocumentPageProps } from './documentPage';
import { FileMenu, type FileMenuProps } from './fileMenu';
import type { DocumentView, ViewName } from './useDocumentView';
import { useLater } from './useLater';
import type { DiagramWords } from './words';

/** Most drawings are in no text. */
const page = () => import('./documentPage');
const compare = () => import('./documentCompare');

export type DocumentScreenProps = Pick<
  FileMenuProps,
  | 'name'
  | 'readOnly'
  | 'screens'
  | 'fileItems'
  | 'documentFolder'
  | 'onOpen'
  | 'onSave'
  | 'onDownload'
  | 'onPrint'
> & {
  stage: Stage;
  words: DiagramWords;
  view: DocumentView;
  /** The row of a table to begin at. */
  tableRow?: number | undefined;
};

type ViewSwitchProps = { words: DiagramWords; view: DocumentView };
/** The way from the text to the drawing, and back. Nothing for a drawing that is in no text. */
export function ViewSwitch({ words, view }: ViewSwitchProps) {
  if (!view.has) return null;
  return (
    <SegmentedControl<ViewName>
      label={words.documentViews}
      value={view.now}
      onChange={view.show}
      items={[
        { id: 'text', title: words.documentAsText },
        { id: 'drawing', title: words.documentAsDrawing },
      ]}
    />
  );
}

function Written(props: DocumentPageProps) {
  const parts = useLater(page);
  return parts === undefined ? null : <parts.DocumentPage {...props} />;
}
function Compared(props: DocumentCompareProps) {
  const parts = useLater(compare);
  return parts === undefined ? null : <parts.DocumentCompare {...props} />;
}

/** The text of a file of Markdown over the drawing, with a bar of its own. */
export function DocumentScreen({ view, ...files }: DocumentScreenProps) {
  const { stage, words, readOnly, onSave } = files;
  const fromTextId = useId();
  const { earlier } = view;
  const given = { stage, diagram: stage.editor.diagram(), words, readOnly };
  const bar = (
    <>
      <FileMenu
        {...files}
        isLimited
        fromTextId={fromTextId}
        templateWindow={undefined}
        onText={() => undefined}
      />
      <ViewSwitch words={words} view={view} />
    </>
  );
  return earlier === undefined ? (
    <Written {...given} onSave={onSave} onDrawing={view.draw}>
      {bar}
    </Written>
  ) : (
    <Compared {...given} earlier={earlier}>
      {bar}
    </Compared>
  );
}
