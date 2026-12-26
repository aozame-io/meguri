/** Files of PlantUML (`.puml`): opened as a drawing that keeps their text, with a page for each diagram in it. */
import type { Diagram } from '../model';
import { diagramsIn } from '../plant/text';
import { readMermaid } from './mermaid';

export function readPlant(text: string): Diagram {
  const pages = diagramsIn(text).flatMap(
    ({ name, text: own }, i) => readMermaid(own, name ?? `Page-${String(i + 1)}`).pages,
  );
  return { pages, kept: undefined };
}
