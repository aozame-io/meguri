import type { Diagram } from 'meguri/react';
import { lazy, Suspense, use, useState } from 'react';

import { Claim } from './Claim';
import { load, save } from './flow';

// Who only looks at a claim does not load the editor
const Edit = lazy(() => import('./Edit'));
const loaded = load();

function Expenses() {
  const [diagram, setDiagram] = useState(use(loaded));
  const [isEditing, setIsEditing] = useState(false);
  const change = (next: Diagram): void => {
    setDiagram(next);
    save(next);
  };
  return (
    <main>
      <h1>Expenses</h1>
      <Claim diagram={diagram} />
      <h2>The flow</h2>
      {isEditing ? (
        <Suspense fallback={<p>Loading…</p>}>
          <Edit diagram={diagram} onChange={change} />
        </Suspense>
      ) : (
        <button type="button" onClick={() => setIsEditing(true)}>
          Change how expenses are approved
        </button>
      )}
    </main>
  );
}

export default function App() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Expenses />
    </Suspense>
  );
}
