/** The buttons of a game controller, named as on the most common one. */
export const PAD_BUTTONS = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'Back',
  'Start',
  'LS',
  'RS',
  'Up',
  'Down',
  'Left',
  'Right',
  'Home',
] as const;
/** Before the name, where it stands in the place of a key. */
const PAD = 'Pad ';
export const isOfPad = (key: string): boolean => key.startsWith(PAD);
/** The button by itself. Nothing for a key. */
export const padButton = (key: string): string | undefined =>
  isOfPad(key) ? key.slice(PAD.length) : undefined;

/** Tells of each button when it goes down. The browser has no event for it, so it is asked for each frame. Gives what ends it. */
export function watchPads(view: Window | null, press: (key: string) => void): () => void {
  if (view === null || typeof view.navigator.getGamepads !== 'function') return () => undefined;
  let frame = 0;
  const ending = new AbortController();
  /** What is down already. Undefined as long as nothing was asked: what is held from before is no press. */
  let held: ReadonlySet<string> | undefined;
  const ask = (): void => {
    const now = new Set(
      view.navigator
        .getGamepads()
        .flatMap((pad, which) =>
          (pad?.buttons ?? []).flatMap(({ pressed }, i) =>
            pressed ? [`${String(which)} ${PAD_BUTTONS[i] ?? String(i)}`] : [],
          ),
        ),
    );
    const before = held;
    held = now;
    if (before !== undefined)
      now.forEach((one) => {
        if (!before.has(one)) press(PAD + one.slice(one.indexOf(' ') + 1));
      });
    // A press may have led to where nobody asks any more
    if (!ending.signal.aborted) frame = view.requestAnimationFrame(ask);
  };
  ask();
  return () => {
    ending.abort();
    view.cancelAnimationFrame(frame);
  };
}
