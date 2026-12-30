/** Shows the drawing that `pageWith` put into the page. */
import { MOST, readDiagram, type Diagram } from '@meguri-dev/core';
import { maxLength, object, optional, parse, pipe, string } from 'valibot';

import '@najimu/ui/styles.css';
import { jsx, render } from '#jsx';

import { LONGEST, linkTo, PUBLIC } from '../../app/src/link';
import type { Told } from '../fill';
import { keptOf, watchNewer } from './keeping';
import { View } from './view';
import { languageOf, wordsIn } from './words';

import './page.css';

const language = languageOf(navigator.languages);
const words = wordsIn(language);
document.documentElement.lang = language;
const root = document.querySelector('#page');
const source = document.querySelector('#drawing')?.textContent ?? '';

const Text = pipe(string(), maxLength(MOST.file));
/** What `pageWith` wrote, wherever the page has been since. */
const ToldOf = object({ text: Text, name: string(), earlier: optional(Text) });

/** The drawing that the reader saw, when it can still be read and is not this one. */
async function seenBefore(seen: string, { text, name }: Told): Promise<Diagram | undefined> {
  if (seen === text) return undefined;
  try {
    return await readDiagram(seen, { name });
  } catch {
    return undefined;
  }
}

if (root !== null && source !== '') {
  try {
    const told = parse(ToldOf, JSON.parse(source));
    const { text, name } = told;
    const [diagram, kept] = await Promise.all([readDiagram(text, { name }), keptOf(told)]);
    const earlier = await seenBefore(kept?.seen ?? told.earlier ?? text, told);
    const link = await linkTo(PUBLIC, { text, name });
    render(
      jsx(View, {
        language,
        words,
        told,
        diagram,
        earlier,
        kept,
        link: link.length > LONGEST ? undefined : link,
      }),
      root,
    );
  } catch (error) {
    root.textContent = words.notRead;
    console.error(error);
  }
  watchNewer(source);
}
