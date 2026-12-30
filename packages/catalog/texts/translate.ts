/**
 * What the catalog itself says, in the language of the toolbar: titles, names of stories, descriptions
 * and those of the props. English is in the stories and the editor; ja.md and zh.md, and
 * partsJa.md and partsZh.md for the parts, have the descriptions by the id of the component or the story.
 */
import ja from './ja.md' with { type: 'text' };
import { NAMES, TITLES } from './labels';
import { languageOf } from './language';
import partsJa from './partsJa.md' with { type: 'text' };
import partsZh from './partsZh.md' with { type: 'text' };
import { PROPS_JA, PROPS_ZH } from './props';
import zh from './zh.md' with { type: 'text' };

type Words = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** `## id` and the Markdown below it, by id. */
const sectionsOf = (markdown: string): Readonly<Record<string, string>> =>
  Object.fromEntries(
    markdown
      .split(/^## /mu)
      .slice(1)
      .map((section) => {
        const end = section.indexOf('\n');
        return [section.slice(0, end).trim(), section.slice(end).trim()];
      }),
  );

export const DESCRIPTIONS: Words = {
  ja: { ...sectionsOf(ja), ...sectionsOf(partsJa) },
  zh: { ...sectionsOf(zh), ...sectionsOf(partsZh) },
};
const PROPS: Words = { ja: PROPS_JA, zh: PROPS_ZH };

type Text = { kind: string; id: string; text: string };

/** For `parameters.docs.translate`. */
export function translate(
  { kind, id, text }: Text,
  { globals }: { globals: Record<string, unknown> },
): string | undefined {
  const language = languageOf(globals);
  if (kind === 'title') return TITLES[language]?.[text];
  if (kind === 'name') return NAMES[language]?.[text];
  // A long comment has line breaks where the code had them
  if (kind === 'arg') return PROPS[language]?.[text.replaceAll(/\s+/gu, ' ')];
  return DESCRIPTIONS[language]?.[id];
}
