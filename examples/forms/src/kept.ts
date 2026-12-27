/** The drawings, kept in this browser. To keep them on your server, change these two. */
import { readDiagram, writeDiagram, type Diagram } from 'meguri/react';

export async function load(name: string, first: Diagram): Promise<Diagram> {
  const kept = localStorage.getItem(name);
  return kept === null ? first : readDiagram(kept);
}
export function save(name: string, diagram: Diagram): void {
  localStorage.setItem(name, writeDiagram(diagram));
}
