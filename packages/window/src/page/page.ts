/** The page itself: it makes the elements, knows which of them has the keyboard, and gathers the words to the window. */
import { PageElement } from './elements';
import { Listening, NOTHING, tell } from './listening';
import { outward, PageText, type PageNode, type Word } from './nodes';

/** What asks how wide a text is, in the way of a canvas. */
type Ruler = { font: string; fillStyle: string; measureText: (text: string) => { width: number } };
export type PageOptions = {
  /** How wide the text is in the font, which is written as in CSS. */
  widthOf: (text: string, font: string) => number;
  /** Opens an address in the browser. */
  visit: (address: string) => void;
  /** Something has changed, and `words` has not been asked since. */
  onChange?: () => void;
};

/** A color in the way a canvas answers: `lavender` becomes `#e6e6fa`. */
const known = (color: string): string => Bun.color(color, 'hex') ?? '#000000';

/** Gives a text for an element that asks for its size: nothing on this page is as large as its text. */
class Canvas extends PageElement {
  readonly #widthOf: PageOptions['widthOf'];
  constructor(page: Page, widthOf: PageOptions['widthOf']) {
    super(page, 'canvas');
    this.#widthOf = widthOf;
  }
  getContext(): Ruler {
    let fill = '#000000';
    const ruler: Ruler = {
      font: '10px sans-serif',
      get fillStyle() {
        return fill;
      },
      set fillStyle(color) {
        fill = known(color);
      },
      measureText: (text) => ({ width: this.#widthOf(text, ruler.font) }),
    };
    return ruler;
  }
}

export class Page extends Listening {
  /** The window of the page, which hears of everything last. */
  readonly defaultView: Listening & {
    requestAnimationFrame: (draw: () => void) => number;
    cancelAnimationFrame: (number: number) => void;
    open: (address: string) => void;
  };
  readonly body: PageElement;
  activeElement: PageElement;
  readonly #options: PageOptions;
  readonly #elements = new Map<number, PageElement>();
  readonly #frames = new Map<number, () => void>();
  #words: Word[] = [];
  #count = 0;
  #frame = 0;

  constructor(options: PageOptions) {
    super();
    this.#options = options;
    this.defaultView = Object.assign(new Listening(), {
      requestAnimationFrame: (draw: () => void): number => {
        this.#frame += 1;
        this.#frames.set(this.#frame, draw);
        options.onChange?.();
        return this.#frame;
      },
      cancelAnimationFrame: (number: number): void => void this.#frames.delete(number),
      open: options.visit,
    });
    this.body = this.createElement('body');
    this.activeElement = this.body;
  }
  count(): number {
    this.#count += 1;
    return this.#count;
  }
  say(word: Word): void {
    if (this.#words.push(word) === 1) this.#options.onChange?.();
  }
  /** An element that is no longer there cannot have the keyboard, nor be under the pointer. */
  gone(node: PageNode): void {
    if (node.contains(this.activeElement)) this.activeElement = this.body;
    const forget = (one: PageNode): void => {
      this.#elements.delete(one.number);
      for (const inner of one.childNodes) forget(inner);
    };
    forget(node);
  }
  createElement(tag: string): PageElement {
    return this.#known(
      tag === 'canvas' ? new Canvas(this, this.#options.widthOf) : new PageElement(this, tag),
    );
  }
  createElementNS(_: string, tag: string): PageElement {
    return this.#known(new PageElement(this, tag));
  }
  createTextNode(text: string): PageText {
    return new PageText(this, text);
  }
  /** What is marked on the page. Nothing can be. */
  getSelection(): null {
    return null;
  }
  focusOn(element: PageElement): void {
    const before = this.activeElement;
    if (before === element) return;
    this.activeElement = element;
    before.hear({ ...NOTHING, type: 'blur', target: before });
    element.hear({ ...NOTHING, type: 'focus', target: element });
  }
  /** The element with that number, while it is there. */
  numbered(number: number): PageElement | undefined {
    return this.#elements.get(number);
  }
  /** Tells the element of what happened, and all around it. `true` when it was dealt with. */
  tell(element: PageElement, type: string, about?: Readonly<Record<string, unknown>>): boolean {
    return tell([...outward(element), this, this.defaultView], type, about);
  }
  /** Draws what waits for it, and gives what the window has to know of it. */
  words(): readonly Word[] {
    const frames = [...this.#frames.values()];
    this.#frames.clear();
    for (const draw of frames) draw();
    const words = this.#words;
    this.#words = [];
    return words;
  }
  #known(element: PageElement): PageElement {
    this.#elements.set(element.number, element);
    return element;
  }
}
