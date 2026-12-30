import type { DiagramWords } from './words';

type StageWords = DiagramWords & {
  naming: string;
  prompts: DiagramWords['slidePrompts'];
  frameName: string;
};
/** What the drawing itself says, in the words of the editor. */
export const stageWords = (words: DiagramWords): StageWords => ({
  ...words,
  naming: words.name,
  prompts: words.slidePrompts,
  frameName: words.shapeNames['frame'] ?? '',
});
