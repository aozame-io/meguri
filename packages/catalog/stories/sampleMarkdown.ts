/** A file of Markdown with two diagrams of Mermaid. */
import { readDiagram } from 'meguri/preact';

export const markdown = await readDiagram(
  `# How we ship

Everyone can start this.

## Steps

\`\`\`mermaid
flowchart LR
  idea[Idea] --> try{Does it work?}
  try -- yes --> ship([Ship it])
  try -- no --> idea
\`\`\`

## Who talks to whom

\`\`\`mermaid
sequenceDiagram
  Ann->>Bo: Please look
  Bo-->>Ann: Looks good
\`\`\`
`,
  { name: 'ship.md' },
);
