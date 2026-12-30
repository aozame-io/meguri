/** `info`: Mermaid draws one line that says which version it is. */
import type { Kind } from './kind';
import { NO_LOOK, sheetFor } from './sheet';

export const INFO: Kind = {
  header: /^info(?!\S)/u,
  tell(text, home) {
    const { draw, things } = sheetFor(home);
    draw('info', 'text', { x: 0, y: 0, width: 160, height: 40 }, 'Mermaid', {
      look: NO_LOOK,
      text: { size: 24, wraps: false, align: 'center', valign: 'middle' },
    });
    return { things, says: [{ at: [0, text.length] }] };
  },
  write: () => undefined,
  isPlotted: true,
};
