/** @jsxRuntime automatic */
/** @jsxImportSource #jsx */
import type { Stage } from '@meguri-dev/core';

import { useId } from '#jsx';
import { SegmentedControl } from '#najimu-ui';

import { FileMenu, type FileMenuProps } from './fileMenu';
import type { DocumentView, ViewName } from './useDocumentView';
import { useLater } from './useLater';
import type { DiagramWords } from './words';

/** Most drawings are in no text. */
const page = () => import('./documentPage');

export type DocumentScreenProps = Pick<
  FileMenuProps,
  'readOnly' | 'screens' | 'onOpen' | 'onSave' | 'onDownload' | 'onPrint'
> & {
  stage: Stage;
  words: DiagramWords;
  view: DocumentView;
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

/** The text of a file of Markdown over the drawing, with a bar of its own. */
export function DocumentScreen({ view, ...files }: DocumentScreenProps) {
  const { stage, words, readOnly, onSave } = files;
  const fromTextId = useId();
  const parts = useLater(page);
  if (parts === undefined) return null;
  const { DocumentPage } = parts;
  return (
    <DocumentPage
      stage={stage}
      diagram={stage.editor.diagram()}
      words={words}
      readOnly={readOnly}
      onSave={onSave}
      onDrawing={view.draw}
    >
      <FileMenu
        {...files}
        templates={[]}
        isLimited
        fromTextId={fromTextId}
        templateWindow={undefined}
        onText={() => undefined}
      />
      <ViewSwitch words={words} view={view} />
    </DocumentPage>
  );
}
