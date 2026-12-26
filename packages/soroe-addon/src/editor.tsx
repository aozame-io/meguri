/** @jsxRuntime automatic */
/** @jsxImportSource preact */
import { emit, on } from '@soroe/soroe/preview-api';
import { readDiagram } from 'meguri/preact';
import { render } from 'preact';

import { EVENTS, type Here } from './events';
import { FlowEditor, type First, type Flow, type Listen } from './flowEditor';
import { followTheme } from './theme';

/** Waits a moment for the server, so that the map is fitted between the panels that it will have. A later answer counts too. */
export const asked = (key: string): Promise<Here | undefined> =>
  new Promise((resolve) => {
    const stop = on(EVENTS.here, (here: Here) => {
      if (here.key === key) resolve(here);
    });
    setTimeout(() => {
      stop();
      resolve(undefined);
    }, 300);
    emit(EVENTS.ask, { key });
  });

/** Takes the editor away, with all that it listens to. */
export const clearFlow = (element: HTMLElement): void => {
  render(null, element);
};

/** Gives what tells the editor that the file has changed. */
export async function showFlow(
  element: HTMLElement,
  flow: Omit<Flow, 'read'>,
): Promise<(content: string) => void> {
  const [saved, answer] = await Promise.all([readDiagram(flow.content), asked(flow.key)]);
  const first = { now: saved, saved };
  return drawFlow(element, { ...flow, read: readDiagram }, { first, answer });
}

type Beginning = { first: First; answer: Here | undefined };
/** The same, for whom has asked the server already. */
export function drawFlow(
  element: HTMLElement,
  flow: Flow,
  { first, answer }: Beginning,
): (content: string) => void {
  followTheme(element);
  let told: ((content: string) => void) | undefined;
  const listen: Listen = (next) => {
    told = next;
  };
  render(<FlowEditor flow={flow} first={first} answer={answer} listen={listen} />, element);
  return (content) => {
    told?.(content);
  };
}
