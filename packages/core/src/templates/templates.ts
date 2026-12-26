/** The drawings to begin with. */
import { newPage, type Diagram } from '../model';
import type { Home } from '../written/things';
import { FLOWS } from './flows';
import { PLANS } from './plans';
import { SCREENS } from './screens';
import { SOFTWARE } from './software';
import type { Language, Template, TemplateKind } from './template';

export const TEMPLATE_KINDS: readonly TemplateKind[] = ['screens', 'flows', 'software', 'plans'];
export const TEMPLATES: readonly Template[] = [...SCREENS, ...FLOWS, ...SOFTWARE, ...PLANS];

export const nameOf = ({ words }: Template, language: Language): string => words[language][0] ?? '';

/** A drawing with nothing but the template on its page. */
export function drawnAlone(
  template: Template,
  language: Language,
  measure?: Home['measure'],
): Diagram {
  const page = newPage(nameOf(template, language));
  const home = { layer: page.things[0]?.id ?? '', route: 'around', measure } as const;
  const things = template.draw(template.words[language], home);
  return { pages: [{ ...page, things: [...page.things, ...things] }], kept: undefined };
}
