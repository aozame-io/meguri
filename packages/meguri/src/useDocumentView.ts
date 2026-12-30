/** Whether the text of a file of Markdown is shown, or the drawing of one of the diagrams in it. */
import type { Stage } from '@meguri-dev/core';

import { useEffect, useRef, useState } from '#jsx';

import type { DiagramEditorProps } from './diagramEditorProps';

export type ViewName = 'text' | 'drawing';
export type DocumentView = {
  /** Whether the drawing is in a text at all. */
  has: boolean;
  now: ViewName;
  /** Whether it is the text that is shown. */
  isRead: boolean;
  show: (next: ViewName) => void;
  /** Shows the drawing on that page. */
  draw: (page: string) => void;
};

type Given = Pick<DiagramEditorProps, 'only' | 'earlier'>;
/** A file of Markdown begins with its text. What is compared with an earlier one is shown as a drawing, where the differences are. */
export function useDocumentView(stage: Stage | undefined, { only, earlier }: Given): DocumentView {
  const [wanted, setWanted] = useState<ViewName>('text');
  const has =
    stage?.editor.diagram().markdown !== undefined && only === undefined && earlier === undefined;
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
    isRead: now === 'text',
    show: setWanted,
    draw(page) {
      stage?.editor.showPage(page);
      setWanted('drawing');
    },
  };
}
