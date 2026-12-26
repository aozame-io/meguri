import type { XmlElement } from '../file/xml';
/** The notes for the speaker, which PowerPoint keeps in pages of their own. */
import { THEMES } from '../theme';
import { namedForm, placeAt } from './forms';
import { COLOR_MAP, FOLLOWS, NAMESPACES, treeOf } from './layouts';
import { named } from './leaves';
import { filled, x } from './parts';

/** A sheet of paper, upright: 7.5 × 10 inches. */
export const PAPER = { width: 720, height: 960 };
const PICTURE = { x: 60, y: 72, width: 600, height: 338 };
const WORDS = { x: 72, y: 440, width: 576, height: 440 };

const slideOn = (isMaster: boolean): XmlElement =>
  x(
    'p:sp',
    {},
    named(
      'p:nvSpPr',
      { id: 2, name: 'Slide' },
      x('p:cNvSpPr', {}, x('a:spLocks', { noGrp: true, noRot: true, noChangeAspect: true })),
      x('p:ph', { type: 'sldImg', idx: isMaster ? 2 : undefined }),
    ),
    isMaster ? x('p:spPr', {}, placeAt('a:xfrm', PICTURE), namedForm('rect')) : x('p:spPr'),
  );
const wordsOn = (lines: readonly string[], isMaster: boolean): XmlElement =>
  x(
    'p:sp',
    {},
    named(
      'p:nvSpPr',
      { id: 3, name: 'Notes' },
      x('p:cNvSpPr', {}, x('a:spLocks', { noGrp: true })),
      x('p:ph', { type: 'body', idx: isMaster ? 3 : 1 }),
    ),
    isMaster ? x('p:spPr', {}, placeAt('a:xfrm', WORDS), namedForm('rect')) : x('p:spPr'),
    x(
      'p:txBody',
      {},
      x('a:bodyPr'),
      x('a:lstStyle'),
      ...lines.map((line) =>
        x('a:p', {}, line === '' ? undefined : x('a:r', {}, x('a:rPr'), x('a:t', {}, line))),
      ),
    ),
  );

export const notesFile = (notes: string): XmlElement =>
  x('p:notes', NAMESPACES, treeOf([slideOn(false), wordsOn(notes.split('\n'), false)]), FOLLOWS);
export const notesMasterFile = (): XmlElement =>
  x(
    'p:notesMaster',
    NAMESPACES,
    treeOf(
      [slideOn(true), wordsOn([''], true)],
      x('p:bg', {}, x('p:bgPr', {}, filled(x('a:schemeClr', { val: 'bg1' })), x('a:effectLst'))),
    ),
    x('p:clrMap', COLOR_MAP),
  );
/** Black on white: they are read on paper. */
export const NOTES_THEME = THEMES.plain;
