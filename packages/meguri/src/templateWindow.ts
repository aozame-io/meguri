import { useId, useState } from '#jsx';

/** The window with the drawings to begin with, which more than one button opens. */
export type TemplateWindow = {
  id: string;
  /** Whether it was opened yet: before that its pictures are not drawn. */
  asked: boolean;
  ask: () => void;
};
export function useTemplateWindow(): TemplateWindow {
  const id = useId();
  const [asked, setAsked] = useState(false);
  return { id, asked, ask: () => setAsked(true) };
}
