/** The catalog that the page is in, for the editor: its parts to be put on the map, and their props. */
import {
  openCatalog,
  type Catalog,
  type CatalogFrame,
  type Props,
  type Screens,
} from '@meguri-dev/core';
import {
  indexEntries,
  loadStory,
  resetFrameArgs,
  storyFrame,
  updateFrameArgs,
} from '@soroe/soroe/preview-api';

import { languageNow } from './language';
import { argsIn, withArgs } from './storyArgs';
import { storyNamed } from './storyName';
import { wordsFor } from './words';

import s from './flowEditor.module.css';

const storyWith = (id: string) =>
  indexEntries().find((one) => one.type === 'story' && one.id === id);

/** The name comes from the file: only a story of this catalog is shown. */
function show(name: string, props: Props): CatalogFrame | undefined {
  const { id, until } = storyNamed(name);
  const story = storyWith(id);
  if (story === undefined) return undefined;
  const element = storyFrame(id, { until, args: props });
  // So that it says how large it is. One with a play function gets this from Soroe
  if (element.src !== '') element.src += '&embed=true';
  element.title = `${story.title}: ${story.name}`;
  // The name of the shape under it would show through
  element.style.background = '#fff';
  let has = props;
  return {
    element,
    set(next) {
      const gone = Object.keys(has).filter((key) => !Object.hasOwn(next, key));
      const isNew = Object.entries(next).some(([key, value]) => has[key] !== value);
      has = next;
      if (gone.length > 0) resetFrameArgs(element, gone);
      if (isNew) updateFrameArgs(element, next);
    },
  };
}

/** `undefined` when the catalog cannot be read, as one of an older Soroe. Then the stories are only chosen in the panel. */
export async function homeCatalog(name: string): Promise<Catalog | undefined> {
  try {
    const own = await openCatalog(new URL('.', document.baseURI).href);
    const details: Catalog['details'] = async (part) => {
      const stories = own.parts.find(({ id }) => id === part)?.stories ?? [];
      const [known, ...loaded] = await Promise.all([
        own.details(part),
        ...stories.map(({ id }) => loadStory(id)),
      ]);
      const read = loaded.flatMap((one) =>
        one === undefined ? [] : [argsIn(one.id, one.args, one.argTypes)],
      );
      return withArgs(known, read);
    };
    return { ...own, address: '', name, details, show, takesAll: true };
  } catch {
    return undefined;
  }
}
/** The same frames for when that catalog is not there yet, or cannot be read. Says so where there is no such story. */
export const screens: Screens = (name, { props, follow }) => {
  const frame = show(name, props);
  if (frame === undefined) {
    const text = document.createElement('p');
    text.className = s['missing'] ?? '';
    text.textContent = wordsFor(languageNow()).unknownStory(storyNamed(name).id);
    return text;
  }
  follow(frame.set);
  return frame.element;
};
