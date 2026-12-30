import { drawSvg, type Diagram, type Formulas, type Page, type Stage } from '@meguri-dev/core';
import { pagesInMarkdown } from '@meguri-dev/core/internal';
import type { Token } from 'marked';

/** Pictures of the diagrams, by what their code blocks say. */
export type Pictures = ReadonlyMap<string, Picture>;
type Picture = { readonly name: string; readonly address: string; readonly page: string };

/** Those that were drawn. A page that is the same has the same picture. */
type Drawn = { readonly formulas: Formulas | undefined; readonly address: string };
const drawn = new WeakMap<Page, Drawn>();
export function addressOf(diagram: Diagram, page: Page, stage: Stage): string {
  const formulas = stage.editor.formulas();
  const known = drawn.get(page);
  // What draws the formulas comes later than the drawing
  if (known?.formulas === formulas && known !== undefined) return known.address;
  // Its lines are dark, whatever the theme is
  const background = '#ffffff';
  const svg = drawSvg(diagram, { page: diagram.pages.indexOf(page), formulas, background });
  const address = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  drawn.set(page, { formulas, address });
  return address;
}
export const picturesOf = (diagram: Diagram, stage: Stage): Pictures =>
  new Map(
    [...pagesInMarkdown(diagram)].map(([text, page]) => [
      text,
      { name: page.name, address: addressOf(diagram, page, stage), page: page.id },
    ]),
  );

/** What is in the code block, if it is one of a diagram. */
export const pictured = ([token]: readonly Token[]): string =>
  token?.type === 'code' && 'lang' in token && /^mermaid\b/iu.test(String(token.lang))
    ? String(token.text).trim()
    : '';
