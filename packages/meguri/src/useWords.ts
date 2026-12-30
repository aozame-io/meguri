import { useMemo } from '#jsx';

import type { DiagramEditorProps } from './diagramEditorProps';
import { wordsOf, type DiagramWords } from './words';

/** The words of the editor, with what the app offers. They are the same until the app gives others, so that what shows nothing else is not drawn again. */
export const useWords = (locale: string, props: DiagramEditorProps): DiagramWords =>
  useMemo(
    () => ({ ...wordsOf(locale, props.words), offers: { ...props, locale } }),
    [locale, props],
  );
