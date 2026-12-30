/** Lets the reader go through the drawing that `pageWith` put into the page. */
import {
  array,
  custom,
  is,
  looseObject,
  maxLength,
  object,
  optional,
  parse,
  picklist,
  pipe,
  string,
} from 'valibot';

import { jsx, render } from '#jsx';

import { MOST } from '../../core/src/outside';
import { createViewer } from '../../core/src/viewer/viewer';
import type { Told } from '../fill';
import { keepWith, keptOf, watchNewer } from './keeping';
import { lookOf, type Listed } from './look';
import { View } from './view';
import { languageOf, wordsIn } from './words';

import './page.css';

const language = languageOf(navigator.languages);
const words = wordsIn(language);
document.documentElement.lang = language;
const root = document.querySelector('#page');
const host = document.querySelector('main');
const source = document.querySelector('#drawing')?.textContent ?? '';

const Text = pipe(string(), maxLength(MOST.file));
/** What `pageWith` wrote, wherever the page has been since. */
const ToldOf = object({
  name: string(),
  facts: Text,
  earlier: optional(Text),
  home: optional(Text),
  link: optional(Text),
});
/** What `factsOf` told. It is only compared and listed: the drawing itself is in the page, drawn. */
const Facts = object({
  pages: array(
    looseObject({
      id: string(),
      name: string(),
      things: array(looseObject({ id: string(), kind: picklist(['shape', 'line', 'layer']) })),
    }),
  ),
});
const isListed = (value: unknown): boolean => is(Facts, value);
const drawingIn = (facts: string): Listed => parse(custom<Listed>(isListed), JSON.parse(facts));

/** The drawing that the reader saw, when it can still be read and is not this one. */
function seenBefore(seen: string, { facts }: Told): Listed | undefined {
  if (seen === facts) return undefined;
  try {
    return drawingIn(seen);
  } catch {
    return undefined;
  }
}

if (root !== null && host !== null && source !== '') {
  try {
    const told = parse(ToldOf, JSON.parse(source));
    const drawing = drawingIn(told.facts);
    const kept = await keptOf(told);
    const earlier = seenBefore(kept?.seen ?? told.earlier ?? told.facts, told);
    let see: (() => void) | undefined;
    let isRead = earlier === undefined;
    document.documentElement.classList.add('viewer');
    host.tabIndex = 0;
    host.ariaLabel = told.name;
    const viewer = createViewer(host, { chooses: true, onChange: () => see?.() });
    const page = drawing.pages.findIndex(({ id }) => id === kept?.page);
    viewer.show(Math.max(0, page));
    if (kept !== undefined && page !== -1) viewer.setView(kept.view);
    keepWith(() => ({
      name: told.name,
      seen: isRead ? told.facts : (kept?.seen ?? told.earlier ?? ''),
      page: drawing.pages[viewer.at()]?.id ?? '',
      view: viewer.view(),
    }));
    render(
      jsx(View, {
        language,
        words,
        told,
        look: lookOf(viewer, drawing),
        earlier,
        onSeen() {
          isRead = true;
        },
        watch(next) {
          see = next;
        },
      }),
      root,
    );
  } catch (error) {
    root.textContent = words.notRead;
    console.error(error);
  }
  watchNewer(source);
}
