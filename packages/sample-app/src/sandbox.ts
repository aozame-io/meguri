/**
 * Runs code that somebody wrote where it can reach nothing: a frame without an origin has no page around it, no store and no cookies,
 * and its rules (CSP) let it load and send nothing. In that frame a worker runs the code, so that one that never ends blocks nothing.
 */
const RULES = "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:";
/** It passes on what the worker says. The code itself is a script of its own there, so its lines are counted as they were written. */
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${RULES}"><script>
addEventListener('message', ({ data: { source, input } }) => {
  const tell = (said) => parent.postMessage(said, '*');
  try {
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    worker.onmessage = ({ data }) => tell({ value: data });
    worker.onerror = (event) => {
      event.preventDefault();
      tell({ text: event.message, line: event.lineno });
    };
    worker.onmessageerror = () => tell({ text: 'DataCloneError' });
    worker.postMessage(input);
  } catch (error) {
    tell({ text: String(error) });
  }
});
</script>`;
/** What comes after the code: it calls the function, and gives back what that returns, or else what it changed. */
const callOf = (name: string): string => `
;self.onmessage = ({ data }) => {
  if (typeof ${name} !== 'function') throw new ReferenceError('no ${name}');
  const result = ${name}(...data);
  if (result instanceof Promise) throw new TypeError('async');
  self.postMessage(result === undefined ? data[0] : result);
};`;

export type Ran =
  | { readonly value: unknown }
  /** Why it did not work, and in which line of the code. */
  | { readonly text: string; readonly line?: number | undefined }
  | { readonly isTooLong: true };
/** It has so long. A drawing of a database that fits into a browser needs far less. */
const LONGEST = 5000;

function saidIn(data: unknown): Ran | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  if ('value' in data) return { value: data.value };
  if (!('text' in data) || typeof data.text !== 'string') return undefined;
  const line = 'line' in data && typeof data.line === 'number' ? data.line : undefined;
  return { text: data.text.replace(/^Uncaught /u, ''), line };
}
/** Calls the function of that name in the code. */
export async function run(
  code: string,
  { name, input, longest = LONGEST }: { name: string; input: readonly unknown[]; longest?: number },
): Promise<Ran> {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.hidden = true;
  frame.srcdoc = FRAME;
  const { promise, resolve } = Promise.withResolvers<Ran>();
  const listen = ({ source, data }: MessageEvent<unknown>): void => {
    if (source !== frame.contentWindow) return;
    const said = saidIn(data);
    if (said !== undefined) resolve(said);
  };
  frame.addEventListener('load', () => {
    frame.contentWindow?.postMessage({ source: `${code}${callOf(name)}`, input }, '*');
  });
  addEventListener('message', listen);
  const timer = setTimeout(() => resolve({ isTooLong: true }), longest);
  document.body.append(frame);
  try {
    return await promise;
  } finally {
    clearTimeout(timer);
    removeEventListener('message', listen);
    // The worker goes with it
    frame.remove();
  }
}
