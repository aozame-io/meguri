/** Whether the text of a file of Markdown is shown, or the drawing of one of the diagrams in it. */
import type { Diagram, Stage } from '@meguri-dev/core';

import { useEffect, useRef, useState } from '#jsx';

import type { DiagramEditorProps } from './diagramEditorProps';

export type ViewName = 'text' | 'drawing';
export type DocumentView = {
  /** Whether the drawing is in a text at all. */
  has: boolean;
  now: ViewName;
  /** What it is compared with. */
  earlier: Diagram | undefined;
  /** Whether it is the text that is shown. */
  isRead: boolean;
  /** Whether something takes the place of the drawing: that text, or a page that is a table. */
  isBehind: boolean;
  show: (next: ViewName) => void;
  /** Shows the drawing on that page. */
  draw: (page: string) => void;
};

type Given = Pick<DiagramEditorProps, 'earlier'>;
/** A file of Markdown begins with its text. */
export function useDocumentView(stage: Stage | undefined, { earlier }: Given): DocumentView {
  const [wanted, setWanted] = useState<ViewName>('text');
  const isText = stage?.editor.diagram().markdown !== undefined;
  const has = isText && (earlier === undefined || earlier.markdown !== undefined);
  const now = has ? wanted : 'drawing';
  const beforeRef = useRef(now);
  useEffect(() => {
    // The bar and the pages have taken their room only now
    if (now === 'drawing' && beforeRef.current === 'text') stage?.commands.fit();
    beforeRef.current = now;
  }, [stage, now]);
  return {
    has,
    now,
    earlier,
    isRead: now === 'text',
    isBehind: now === 'text' || stage?.editor.drawn().cells !== undefined,
    show: setWanted,
    draw(page) {
      stage?.editor.showPage(page);
      setWanted('drawing');
    },
  };
}
