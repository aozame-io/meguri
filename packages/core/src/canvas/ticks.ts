/** Calls `step` for each picture that the screen shows, with how long it has gone on, in milliseconds, as long as that gives `true`. Gives what ends it early. */
export function ticking(
  view: Pick<Window, 'cancelAnimationFrame' | 'requestAnimationFrame'>,
  step: (time: number) => boolean,
): () => void {
  let began: number | undefined;
  const next = (now: number): void => {
    began ??= now;
    if (step(now - began)) frame = view.requestAnimationFrame(next);
  };
  let frame = view.requestAnimationFrame(next);
  return () => {
    view.cancelAnimationFrame(frame);
  };
}
