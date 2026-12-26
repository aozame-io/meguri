import { useId, useState } from '#jsx';

/** The window with the drawings to begin with, which more than one button opens. */
export type TemplateWindow = {
  id: string;
  /** Whether it was opened yet: before that its pictures are not drawn. */
  asked: boolean;
  ask: () => void;
};
/** `isOffered` is not so where an app has steps of its own but no templates: ours have none of its steps. */
export function useTemplateWindow(isOffered: boolean): TemplateWindow | undefined {
  const id = useId();
  const [asked, setAsked] = useState(false);
  return isOffered ? { id, asked, ask: () => setAsked(true) } : undefined;
}
