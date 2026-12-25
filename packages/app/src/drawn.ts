/** In a window that can draw (`packages/layer`), the drawing is painted by the window, over the page. All else stays as it is. */
import { paintInto, type StageLayers } from '@meguri-dev/core';
import { drawOver } from '@meguri-dev/layer';

import { stageRules } from './stageRules' with { type: 'macro' };

/** What the page shows over a drawing. Menus and dialogs are asked for by what they are, the rest by where it lies. */
function* over(host: HTMLElement): Iterable<Element> {
  yield* document.querySelectorAll('[popover]:popover-open, dialog[open]');
  // The field for a text, the signs of comments, and real screens
  // oxlint-disable-next-line no-restricted-syntax -- yield は forEach の中に書けない
  for (const own of host.children)
    if (own.classList.contains('meguri-screens')) yield* own.querySelectorAll('.meguri-screen');
    else yield own;
  // The search, the small map, the buttons for letters, and the panels of a narrow window
  const editor = host.closest('section');
  if (editor !== null) yield* editor.querySelectorAll('[class*="over-canvas"] > *, aside');
}
const veil = (): number => (document.querySelector('dialog:modal') === null ? 0 : 0.4);

export async function drawInWindow(): Promise<void> {
  const rules = await stageRules();
  paintInto((host) => {
    const place = drawOver(host, { rules, over, veil });
    const [paper, front] = ['meguri-paper', 'meguri-over'].map((name) => {
      const svg = place.ownerDocument.createElement('svg');
      svg.setAttribute('class', name);
      place.append(svg);
      return svg;
    });
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- 舞台が触る分だけを持つ、小さな DOM の要素
    return [paper, front] as unknown as StageLayers;
  });
}
