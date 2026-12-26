/** The words in all languages. The app of its own puts another file in the place of this one: packages/app/oneLanguage.ts. */
import { en } from './wordsEn';
import { ja } from './wordsJa';
import { zh } from './wordsZh';

export const LANGUAGES = { en, ja, zh } as const;
