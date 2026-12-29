/** The list of forms in the format panel, which the menu of the drawing opens. */
import { useState } from '#jsx';

import { toggled, type Panels } from './panels';

type SetPanels = (change: (before: Panels) => Panels) => void;
/** Steps of an app stay as it gives them: then nothing is `offered`. */
export function useForms(setPanels: SetPanels, offered: boolean) {
  const [isAsked, setIsAsked] = useState(false);
  return {
    /** Whether the menu asked for the list, until it is open. */
    isAsked,
    show: offered
      ? (): void => {
          setPanels((before) => (before.format ? before : toggled(before, 'format')));
          setIsAsked(true);
        }
      : undefined,
    shown: (): void => setIsAsked(false),
  };
}
