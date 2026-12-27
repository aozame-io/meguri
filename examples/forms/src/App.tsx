import type { Diagram } from 'meguri/react';
import { lazy, Suspense, use, useState } from 'react';

import { firstForm } from './fields';
import { firstFlow } from './flow';
import { load, save } from './kept';
import { Request } from './Request';

// Who only sends a request does not load what a form is made with
const FormBuilder = lazy(async () => ({ default: (await import('./FormBuilder')).FormBuilder }));
const FlowBuilder = lazy(async () => ({ default: (await import('./FlowBuilder')).FlowBuilder }));

const PARTS = { request: 'Send a request', form: 'Change the form', flow: 'Change the flow' };
type Part = keyof typeof PARTS;
const NAMES = Object.keys(PARTS) as Part[];

const loaded = Promise.all([load('form', firstForm), load('flow', firstFlow)]);

function Expenses() {
  const [first, second] = use(loaded);
  const [form, setForm] = useState(first);
  const [flow, setFlow] = useState(second);
  const [part, setPart] = useState<Part>('request');
  return (
    <main>
      <h1>Expenses</h1>
      <nav>
        {NAMES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === part}
            onClick={() => setPart(name)}
          >
            {PARTS[name]}
          </button>
        ))}
      </nav>
      <Suspense fallback={<p>Loading…</p>}>
        {part === 'request' && <Request form={form} flow={flow} />}
        {part === 'form' && (
          <FormBuilder
            diagram={form}
            onChange={(next: Diagram) => {
              setForm(next);
              save('form', next);
            }}
          />
        )}
        {part === 'flow' && (
          <FlowBuilder
            form={form}
            diagram={flow}
            onChange={(next: Diagram) => {
              setFlow(next);
              save('flow', next);
            }}
          />
        )}
      </Suspense>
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
