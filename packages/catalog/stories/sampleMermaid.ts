/** A file of Mermaid, which keeps its text. */
import { readDiagram } from 'meguri/preact';

export const mermaid = await readDiagram(`flowchart LR
  %% From the cart to the door
  A[Cart] --> B{Paid?}
  B -- yes --> C[Pack it]
  B -- no --> D([Remind them])
  D -.-> B
  style B fill:#fbf3c0,stroke:#8a6d00`);
