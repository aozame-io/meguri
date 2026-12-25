/** Gives the page of the window the names that a browser has, for a program that was written for one. */
import { PageElement } from './page/elements';
import { PageNode } from './page/nodes';
import type { Window } from './window';

export function actAsPage(window: Window): void {
  class Watch {
    readonly #tell: () => void;
    #stop: (() => void) | undefined;
    constructor(tell: () => void) {
      this.#tell = tell;
    }
    /** Only the window itself has a size. */
    observe(): void {
      this.#stop ??= window.onResize(() => this.#tell());
    }
    disconnect(): void {
      this.#stop?.();
      this.#stop = undefined;
    }
  }
  Object.assign(globalThis, {
    document: window.page,
    Node: PageNode,
    Element: PageElement,
    ResizeObserver: Watch,
  });
}
