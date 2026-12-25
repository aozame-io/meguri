/** Who hears of what happens to an element, and to those around it. */

/** What happened, with whatever more an event of its kind has. */
export type Happening = {
  readonly type: string;
  readonly target: unknown;
  defaultPrevented: boolean;
  preventDefault: () => void;
  stopPropagation: () => void;
};
type Listener = (event: Happening) => void;
type Options = { signal?: AbortSignal };

export class Listening {
  // Few of the elements have one
  #listeners: Map<string, Set<Listener>> | undefined;

  addEventListener(type: string, listener: Listener, { signal }: Options = {}): void {
    if (signal?.aborted === true) return;
    this.#listeners ??= new Map();
    const all = this.#listeners.get(type) ?? new Set();
    this.#listeners.set(type, all.add(listener));
    signal?.addEventListener('abort', () => void all.delete(listener), { once: true });
  }
  removeEventListener(type: string, listener: Listener): void {
    this.#listeners?.get(type)?.delete(listener);
  }
  hear(event: Happening): void {
    for (const listener of this.#listeners?.get(event.type) ?? []) listener(event);
  }
}

/** Tells all on the way, from the inner one out. `true` when one of them did what there is to do. */
export function tell(
  all: readonly Listening[],
  type: string,
  about: Readonly<Record<string, unknown>> = {},
): boolean {
  const way = { isStopped: false };
  const event: Happening = {
    ...about,
    type,
    target: all[0],
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true;
    },
    stopPropagation() {
      way.isStopped = true;
    },
  };
  for (const one of all) {
    one.hear(event);
    if (way.isStopped) break;
  }
  return event.defaultPrevented;
}

/** What is told to one only, and asks for no answer. */
export const NOTHING = {
  defaultPrevented: false,
  preventDefault(): void {
    // Nobody waits for an answer
  },
  stopPropagation(): void {
    // It is told to one only
  },
};
