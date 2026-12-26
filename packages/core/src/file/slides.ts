/**
 * Slides in a file. In a `.drawio` file the size is that of its paper, as other programs show it, and a word of our own on
 * the outermost cell says that the page is a slide.
 */
import type { Shape } from '../model';
import { SLOTS, soundSlide, type Slide, type Slot } from '../slide';
import { extraIn, withExtraIn } from './extras';
import { numberOf, type Find } from './find';
import { number, partsOf, string, type Read } from './values';
import { onOutermost, type XmlElement } from './xml';

const SLIDE = 'meguriSlide';
const SLOT = 'meguriSlot';
const NOTES = 'meguriNotes';

export const readSlide: Read<Slide> = (value, at) => {
  const { need } = partsOf(value, at);
  return soundSlide({ width: need('width', number), height: need('height', number) });
};

export function slideIn(around: XmlElement | undefined, model: XmlElement): Slide | undefined {
  if (around?.attrs[SLIDE] !== '1') return undefined;
  return soundSlide({
    width: numberOf(model.attrs['pageWidth'], 1280),
    height: numberOf(model.attrs['pageHeight'], 720),
  });
}
export function withSlideIn(
  element: XmlElement,
  slide: Slide | undefined,
  model: XmlElement,
): XmlElement {
  const before = element.name === 'mxCell' ? undefined : slideIn(element, model);
  return (before === undefined) === (slide === undefined)
    ? element
    : onOutermost(element, SLIDE, slide && '1');
}
/** Nothing where nothing is written. */
export const readNotes: Read<string | undefined> = (value, at) => {
  const notes = string(value, at);
  return notes === '' ? undefined : notes;
};
export const notesIn = (around: XmlElement | undefined): string | undefined =>
  extraIn(around, NOTES, readNotes);
export const withNotesIn = (element: XmlElement, notes: string | undefined): XmlElement =>
  withExtraIn(element, NOTES, [element.name === 'mxCell' ? undefined : notesIn(element), notes]);

/** The paper of the page. That of a page without an end stays as it was. */
export const sizeAs = (slide: Slide | undefined): Record<string, string> =>
  slide === undefined
    ? {}
    : { pageWidth: String(slide.width), pageHeight: String(slide.height), page: '1' };

export function slotOf(find: Find): Pick<Shape, 'slot'> {
  const slot = SLOTS.find((one) => one === find(SLOT));
  return slot === undefined ? {} : { slot };
}
export const slotIn = (slot: Slot | undefined): Record<string, string | undefined> => ({
  [SLOT]: slot,
});
