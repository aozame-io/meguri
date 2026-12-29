/** The words in all languages. With the condition `meguri-one-language` readersLanguage.ts takes the place of this file. */
import type { Language } from '@meguri-dev/core/internal';

import type { DiagramWords } from './words';
import { en } from './wordsEn';
import { ja } from './wordsJa';
import { zh } from './wordsZh';

export const LANGUAGES = { en, ja, zh } as const;

export const wordsIn = (language: Language): DiagramWords => LANGUAGES[language];
