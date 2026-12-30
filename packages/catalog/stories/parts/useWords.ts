import { useLocale } from '@najimu/ui/preact';

import { wordsOf, type DiagramWords } from '../../../meguri/src/words';

/** The words of the editor in the language of the toolbar, which its parts are given. */
export const useWords = (): DiagramWords => wordsOf(useLocale(undefined), undefined);
