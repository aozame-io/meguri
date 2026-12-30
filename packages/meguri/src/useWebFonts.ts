/** Fonts from the web, from the sites that the reader has allowed. Whoever sent a drawing would else learn who opens it. */
import type { Diagram, Stage } from '@meguri-dev/core';
import { fontHostsFrom, fontsOf, loadFonts, onFonts } from '@meguri-dev/core/internal';

import { useEffect } from '#jsx';

const KEPT = 'meguri.fontHosts';
let hosts: readonly string[] | undefined;
let missing: readonly string[] = [];

function allowed(): readonly string[] {
  try {
    hosts ??= fontHostsFrom(localStorage.getItem(KEPT));
  } catch {
    hosts ??= [];
  }
  return hosts;
}
const hostOf = (source: string): string => new URL(source).host;
export function allowHosts(more: readonly string[]): void {
  hosts = [...new Set([...allowed(), ...more])];
  try {
    localStorage.setItem(KEPT, JSON.stringify(hosts));
  } catch {
    // It holds as long as the page is open
  }
}
export const allowSource = (source: string): void => allowHosts([hostOf(source)]);

/** The sites with fonts for the drawing that nobody has allowed yet, and the fonts that could not be had. */
export function fontsLeft(diagram: Diagram): {
  asked: readonly string[];
  missing: readonly string[];
} {
  const wanted = fontsOf(diagram);
  const asked = new Set(wanted.map(({ source }) => hostOf(source)));
  allowed().forEach((host) => {
    asked.delete(host);
  });
  return {
    asked: [...asked],
    missing: missing.filter((name) => wanted.some(({ family }) => family === name)),
  };
}

export function useWebFonts(stage: Stage | undefined): void {
  const diagram = stage?.editor.diagram();
  const count = allowed().length;
  useEffect(() => {
    const again = (): void => {
      stage?.editor.renew();
    };
    return onFonts(again);
  }, [stage]);
  useEffect(() => {
    if (diagram === undefined) return;
    const wanted = fontsOf(diagram).filter(({ source }) => allowed().includes(hostOf(source)));
    if (wanted.length === 0) return;
    const load = async (): Promise<void> => {
      const failed = await loadFonts(wanted);
      if (failed.join('\n') === missing.join('\n')) return;
      missing = failed;
      stage?.editor.renew();
    };
    void load();
  }, [stage, diagram, count]);
}
