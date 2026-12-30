/** What the window of the drawings to begin with needs before it has read them. */
import { NO_THING } from '../brands';
import { answered, loadDesigns } from '../designs/later';
import { newPage, type Diagram, type Thing } from '../model';
import { loadLate } from '../more/later';
import type { Home } from '../written/things';
import type { Language, Template, TemplateKind } from './template';

export const TEMPLATE_KINDS: readonly TemplateKind[] = ['screens', 'flows', 'software', 'plans'];

/** They take room that an editor does not need at its start. */
export const readTemplates = async (): Promise<readonly Template[]> => {
  const [{ TEMPLATES }] = await Promise.all([import('./templates'), loadDesigns(), loadLate()]);
  return TEMPLATES;
};

export const nameOf = ({ words }: Template, language: Language): string => words[language][0] ?? '';

/** A drawing with nothing but that on its page. */
export function drawnBy(
  name: string,
  draw: (home: Home) => readonly Thing[],
  measure?: Home['measure'],
): Diagram {
  const page = newPage(name);
  const home = { layer: page.things[0]?.id ?? NO_THING, route: 'around', measure } as const;
  return {
    pages: [answered({ ...page, things: [...page.things, ...draw(home)] })],
    kept: undefined,
  };
}
export const drawnAlone = (
  template: Template,
  language: Language,
  measure?: Home['measure'],
): Diagram =>
  drawnBy(
    nameOf(template, language),
    (home) => template.draw(template.words[language], home),
    measure,
  );
