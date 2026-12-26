import type { Kit, Stage } from '@meguri-dev/core';

import type { DiagramEditorProps } from './diagramEditorProps';
import { useFormulas } from './useFormulas';
import { useKits } from './useKits';
import { useLogos } from './useLogos';

type Given = Pick<DiagramEditorProps, 'kits' | 'formulas' | 'iconSets'>;
/** What the app has for the drawing, and what of it is loaded when the drawing needs it. Gives the kits. */
export function useLoaded(
  stage: Stage | undefined,
  { kits, formulas, iconSets }: Given,
  onNoFormulas: () => void,
): readonly Kit[] {
  useFormulas(stage, formulas, onNoFormulas);
  useLogos(stage, iconSets);
  return useKits(stage, kits);
}
