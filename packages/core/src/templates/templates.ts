/** The drawings to begin with. */
import { newPage, type Diagram, type Thing } from '../model';
import type { Home } from '../written/things';
import { FLOWS } from './flows';
import { PLANS } from './plans';
import { SCREENS } from './screens';
import { SOFTWARE } from './software';
import type { Language, Template, TemplateKind } from './template';

export const TEMPLATE_KINDS: readonly TemplateKind[] = ['screens', 'flows', 'software', 'plans'];
export const TEMPLATES: readonly Template[] = [...SCREENS, ...FLOWS, ...SOFTWARE, ...PLANS];

export const nameOf = ({ words }: Template, language: Language): string => words[language][0] ?? '';

/** A drawing with nothing but that on its page. */
export function drawnBy(
  name: string,
  draw: (home: Home) => readonly Thing[],
  measure?: Home['measure'],
): Diagram {
  const page = newPage(name);
  const home = { layer: page.things[0]?.id ?? '', route: 'around', measure } as const;
  return { pages: [{ ...page, things: [...page.things, ...draw(home)] }], kept: undefined };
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
