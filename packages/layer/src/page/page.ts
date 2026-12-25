/** The small page itself: it makes the elements, knows them by their numbers, and gathers the words to the drawing. */
import { PageElement } from './elements';
import { PageText, type PageNode, type Word } from './nodes';

export class Page {
  readonly #onChange: () => void;
  readonly #elements = new Map<number, PageElement>();
  #words: Word[] = [];
  #count = 0;

  /** `onChange`: something has changed, and `words` has not been asked since. */
  constructor(onChange: () => void) {
    this.#onChange = onChange;
  }
  count(): number {
    this.#count += 1;
    return this.#count;
  }
  say(word: Word): void {
    if (this.#words.push(word) === 1) this.#onChange();
  }
  /** An element that is no longer there cannot be under the pointer. */
  gone(node: PageNode): void {
    this.#elements.delete(node.number);
    node.childNodes.forEach((inner) => {
      this.gone(inner);
    });
  }
  createElement(tag: string): PageElement {
    const element = new PageElement(this, tag);
    this.#elements.set(element.number, element);
    return element;
  }
  createElementNS(_: string, tag: string): PageElement {
    return this.createElement(tag);
  }
  createTextNode(text: string): PageText {
    return new PageText(this, text);
  }
  /** The element with that number, while it is there. */
  numbered(number: number): PageElement | undefined {
    return this.#elements.get(number);
  }
  /** What the drawing has to know of the changes since it was asked last. */
  words(): readonly Word[] {
    const words = this.#words;
    this.#words = [];
    return words;
  }
}
