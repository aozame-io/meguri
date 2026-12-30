/** A file of Markdown with two diagrams of Mermaid. */
import { readDiagram, writeDiagram } from 'meguri/preact';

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

/** The same after an AI wrote in it. */
export const markdownLater = await readDiagram(
  writeDiagram(markdown)
    .replace('Everyone can start this.', 'Everyone in the team can start this.')
    .replace('idea[Idea] --> try', 'idea[Idea] --> plan[Plan] --> try')
    .replace('## Who', 'Ask Ann when it is urgent.\n\n## Who'),
  { name: 'ship.md' },
);

export const mdx = await readDiagram(
  `import { Note } from './parts';

export const days = 14;

# Refunds

Everybody can send a thing back for {days} days.

<Note kind="info">

**Keep the box**, so that it comes back whole.

</Note>

\`\`\`mermaid
flowchart LR
  sent[Sent back] --> check{Whole?}
  check -->|yes| paid([Paid back])
  check -->|no| ask[Ask the customer]
\`\`\`
`,
  { name: 'refunds.mdx' },
);

/** With a diagram that has a line which cannot be read. */
export const markdownUnread = await readDiagram(
  `# How we ship

\`\`\`mermaid
flowchart LR
  idea[Idea] --> try{Does it work?}
\`\`\`

\`\`\`mermaid
pie
  "Works" : 7
  "Does not" 3
\`\`\`
`,
  { name: 'ship.md' },
);
