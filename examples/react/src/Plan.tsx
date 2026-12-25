import {
  DiagramEditor,
  diagramFromText,
  readDiagram,
  writeDiagram,
  type Diagram,
} from 'meguri/react';
import { use } from 'react';

const FIRST = `flowchart LR
  cart[Cart] --> paid{Paid?}
  paid -- yes --> sent([Sent])
  paid -- no --> cart`;

// Kept in this browser. To keep it on your server, change these two
async function load(): Promise<Diagram> {
  const kept = localStorage.getItem('plan');
  return kept === null ? diagramFromText(FIRST) : readDiagram(kept);
}
function save(diagram: Diagram): void {
  localStorage.setItem('plan', writeDiagram(diagram));
}

const loaded = load();

export default function Plan() {
  return <DiagramEditor label="Order" defaultDiagram={use(loaded)} onSave={save} />;
}
