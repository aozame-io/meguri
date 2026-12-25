/** The elements of the page. */
import { outward, PageNode } from './nodes';
import type { Page } from './page';

const dashed = (name: string): string =>
  name.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** `data-…` as the properties of an object. */
const dataOf = (element: PageElement): Record<string, string | undefined> =>
  new Proxy<Record<string, string | undefined>>(
    {},
    {
      get: (_, name) =>
        typeof name === 'string'
          ? (element.getAttribute(`data-${dashed(name)}`) ?? undefined)
          : undefined,
      set(_, name, value) {
        if (typeof name === 'string') element.setAttribute(`data-${dashed(name)}`, String(value));
        return true;
      },
      deleteProperty(_, name) {
        if (typeof name === 'string') element.removeAttribute(`data-${dashed(name)}`);
        return true;
      },
      has: (_, name) => typeof name === 'string' && element.hasAttribute(`data-${dashed(name)}`),
    },
  );

/** `[data-thing]` and `.name`, and several of them with commas between. */
const isLike = (element: PageElement, selector: string): boolean =>
  selector.split(',').some((part) => {
    const one = part.trim();
    if (one.startsWith('.')) return element.classList.contains(one.slice(1));
    const attribute = /^\[(?<name>[\w-]+)\]$/u.exec(one)?.groups?.['name'];
    return attribute === undefined ? element.nodeName === one : element.hasAttribute(attribute);
  });

export class PageElement extends PageNode {
  readonly #attributes = new Map<string, string>();
  // Made when they are asked for: a large drawing has a hundred thousand elements, and few of them are ever asked
  #data: Record<string, string | undefined> | undefined;
  #style: Record<string, string> | undefined;
  /** Its size on the screen. Only the place for the drawing has one. */
  size = { width: 0, height: 0 };

  constructor(page: Page, tag: string) {
    super(page, 1, tag);
    page.say(['make', this.number, tag]);
  }
  get dataset(): Record<string, string | undefined> {
    this.#data ??= dataOf(this);
    return this.#data;
  }
  /** What the drawing says of the look of an element that is no part of a picture. */
  get style(): Record<string, string> {
    this.#style ??= {};
    return this.#style;
  }
  get classList(): { add: (name: string) => void; contains: (name: string) => boolean } {
    const names = this.className.split(' ');
    return {
      add: (name) => {
        if (!names.includes(name)) this.className = `${this.className} ${name}`.trim();
      },
      contains: (name) => names.includes(name),
    };
  }
  get className(): string {
    return this.getAttribute('class') ?? '';
  }
  set className(names: string) {
    this.setAttribute('class', names);
  }
  get tabIndex(): number {
    return Number(this.getAttribute('tabindex') ?? -1);
  }
  set tabIndex(place: number) {
    this.setAttribute('tabindex', String(place));
  }
  get clientWidth(): number {
    return this.size.width;
  }
  get clientHeight(): number {
    return this.size.height;
  }
  getAttribute(name: string): string | null {
    return this.#attributes.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.#attributes.has(name);
  }
  setAttribute(name: string, value: string): void {
    if (this.#attributes.get(name) === value) return;
    this.#attributes.set(name, value);
    this.ownerDocument.say(['set', this.number, name, value]);
  }
  removeAttribute(name: string): void {
    if (this.#attributes.delete(name)) this.ownerDocument.say(['set', this.number, name, null]);
  }
  toggleAttribute(name: string, isOn = !this.hasAttribute(name)): void {
    if (isOn) this.setAttribute(name, '');
    else this.removeAttribute(name);
  }
  closest(selector: string): PageElement | null {
    const found = outward(this).find((one) => one instanceof PageElement && isLike(one, selector));
    return found instanceof PageElement ? found : null;
  }
  getBoundingClientRect(): Record<
    'left' | 'top' | 'right' | 'bottom' | 'width' | 'height',
    number
  > {
    const { width, height } = this.size;
    return { left: 0, top: 0, right: width, bottom: height, width, height };
  }
  setPointerCapture(): void {
    // The window tells of the pointer until it is let go, wherever it is
  }
  focus(): void {
    this.ownerDocument.focusOn(this);
  }
}
