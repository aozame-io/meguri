/**
 * The part of the addon in the canvas: the docs page of a component whose stories have play functions ends with a
 * diagram of what they do. The code for that is loaded only on such a page.
 */
import type { IndexEntry } from '@soroe/soroe';
import { indexEntries, onDocsRendered } from '@soroe/soroe/preview-api';

/** The stories on the docs page, if it is a generated one, that have a play function. */
function playsOn(page: IndexEntry): IndexEntry[] {
  if (!page.tags.includes('autodocs')) return [];
  const kind = page.id.slice(0, page.id.lastIndexOf('--') + 2);
  return indexEntries().filter(
    ({ id, type, subtype, tags }) =>
      id.startsWith(kind) &&
      type === 'story' &&
      subtype !== 'test' &&
      ['autodocs', 'play-fn'].every((tag) => tags.includes(tag)),
  );
}

/** `saved`: the diagrams that were saved as the catalog was built, by the names of their files. */
export function drawPlays(saved: Readonly<Record<string, string>>): void {
  onDocsRendered(async (page, parameters) => {
    const stories = playsOn(page);
    if (stories.length === 0) return;
    const { addPlays } = await import('./playsPart');
    addPlays(stories, parameters['flow'], saved);
  });
}
