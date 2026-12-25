/**
 * As much of a page as a program that draws with SVG touches: elements that lie in each other, with attributes. Nothing is
 * drawn here. Each change is a word to the drawing, which has the same elements and paints them.
 */
import type { Page } from './page';

/** A word to the drawing about its elements, which it knows by their numbers. `0` stands for none. */
export type Word =
  | readonly ['make', id: number, tag: string]
  | readonly ['write', id: number, text: string]
  | readonly ['set', id: number, name: string, value: string | null]
  | readonly ['put', id: number, parent: number, before: number]
  | readonly ['drop', id: number];

export class PageNode {
  readonly ownerDocument: Page;
  readonly number: number;
  readonly nodeType: number;
  readonly nodeName: string;
  parentNode: PageNode | null = null;
  firstChild: PageNode | null = null;
  lastChild: PageNode | null = null;
  nextSibling: PageNode | null = null;
  previousSibling: PageNode | null = null;

  constructor(page: Page, type: number, name: string) {
    this.ownerDocument = page;
    this.number = page.count();
    this.nodeType = type;
    this.nodeName = name;
  }
  get childNodes(): PageNode[] {
    const all: PageNode[] = [];
    // oxlint-disable-next-line no-restricted-syntax -- the nodes hang on each other, and there is no list of them
    for (let one = this.firstChild; one !== null; one = one.nextSibling) all.push(one);
    return all;
  }
  get textContent(): string {
    return this.childNodes.map((one) => one.textContent).join('');
  }
  set textContent(text: string) {
    this.replaceChildren(...(text === '' ? [] : [this.ownerDocument.createTextNode(text)]));
  }
  contains(other: unknown): boolean {
    return other instanceof PageNode && outward(other).includes(this);
  }
  append(...nodes: PageNode[]): void {
    nodes.forEach((node) => {
      this.#put(node, null);
    });
  }
  before(...nodes: PageNode[]): void {
    const { parentNode } = this;
    if (parentNode !== null)
      nodes.forEach((node) => {
        parentNode.#put(node, this);
      });
  }
  replaceChildren(...nodes: PageNode[]): void {
    this.childNodes.forEach((node) => {
      node.remove();
    });
    this.append(...nodes);
  }
  remove(): void {
    if (this.parentNode === null) return;
    this.#loosen();
    this.ownerDocument.say(['drop', this.number]);
    this.ownerDocument.gone(this);
  }
  #put(node: PageNode, before: PageNode | null): void {
    node.#loosen();
    node.parentNode = this;
    node.nextSibling = before;
    node.previousSibling = before === null ? this.lastChild : before.previousSibling;
    if (node.previousSibling === null) this.firstChild = node;
    else node.previousSibling.nextSibling = node;
    if (before === null) this.lastChild = node;
    else before.previousSibling = node;
    this.ownerDocument.say(['put', node.number, this.number, before?.number ?? 0]);
  }
  /** Takes it out from between those beside it. */
  #loosen(): void {
    const { parentNode, previousSibling, nextSibling } = this;
    if (parentNode === null) return;
    if (previousSibling === null) parentNode.firstChild = nextSibling;
    else previousSibling.nextSibling = nextSibling;
    if (nextSibling === null) parentNode.lastChild = previousSibling;
    else nextSibling.previousSibling = previousSibling;
    this.parentNode = null;
    this.previousSibling = null;
    this.nextSibling = null;
  }
}

/** The node and all that it lies in, from the inner one out. */
export function outward(from: PageNode): PageNode[] {
  const all: PageNode[] = [];
  // oxlint-disable-next-line no-restricted-syntax -- goes up from parent to parent
  for (let one: PageNode | null = from; one !== null; one = one.parentNode) all.push(one);
  return all;
}

export class PageText extends PageNode {
  #text: string;
  constructor(page: Page, text: string) {
    super(page, 3, '#text');
    this.#text = text;
    page.say(['write', this.number, text]);
  }
  override get textContent(): string {
    return this.#text;
  }
  override set textContent(text: string) {
    this.#text = text;
    this.ownerDocument.say(['write', this.number, text]);
  }
}
