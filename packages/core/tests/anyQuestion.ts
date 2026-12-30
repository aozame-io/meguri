/** All that the panels ask for. */
import type { Told } from './toldEditor';

/** What the panels ask after each edit. */
export function askAll({ commands }: Told): void {
  commands.problems();
  commands.chosenStep();
  commands.copied();
  commands.read();
  commands.changes();
  commands.isMeasured();
  commands.notedMarks(() => true);
  commands.table();
  commands.variants();
  commands.component();
  commands.asks();
  commands.questions();
  commands.homes();
  commands.styles();
  commands.usedColors();
  commands.contents();
  commands.componentNames();
  commands.kits();
  commands.tags();
  commands.order();
  commands.styleText();
}
