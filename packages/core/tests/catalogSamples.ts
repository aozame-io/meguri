/** The files of a small published catalog, as Soroe writes them. */
const story = (id: string, title: string, name: string, more: object = {}): object => ({
  id,
  title,
  name,
  type: 'story',
  subtype: 'story',
  tags: ['dev', 'test'],
  ...more,
});
const entries = [
  story('parts-button--primary', 'Parts/Button', 'Primary'),
  story('parts-button--danger', 'Parts/Button', 'Danger'),
  story('parts-button--hidden', 'Parts/Button', 'Hidden', { tags: ['test'] }),
  story('parts-button--docs', 'Parts/Button', 'Docs', { type: 'docs' }),
  story('pages-shop--default', 'Pages/Shop', 'Default'),
];
const ref = (kind: string): object => ({
  $ref: `../services/core/${kind}/parts-button.json#/components/parts-button`,
});
const choice = (...names: string[]): object => ({
  name: 'enum',
  value: names.map((name) => ({ value: JSON.stringify(name) })),
});
const text = { name: 'string' };

export const FILES: Readonly<Record<string, unknown>> = {
  'index.json': { v: 5, entries: Object.fromEntries(entries.map((one, i) => [String(i), one])) },
  'manifests/components.json': {
    v: 1,
    components: {
      'parts-button': {
        id: 'parts-button',
        name: 'Button',
        description: 'Starts an action.',
        docgen: ref('docgen'),
        stories: ref('story-docs'),
      },
      'pages-shop': {
        id: 'pages-shop',
        docgen: { $ref: 'https://elsewhere.example/docgen.json' },
      },
    },
  },
  'services/core/docgen/parts-button.json': {
    components: {
      'parts-button': {
        name: 'Button',
        reactDocgenTypescript: {
          props: {
            label: { required: true, description: 'What happens', type: text },
            tone: { type: choice('plain', 'danger'), defaultValue: { value: "'plain'" } },
            count: { type: { name: 'number' } },
            disabled: { type: { name: 'boolean' }, defaultValue: { value: 'false' } },
            icon: { type: { name: 'ReactNode', raw: 'ReactNode' } },
            onClick: { type: { name: '() => void', raw: '() => void' } },
            className: { type: text },
          },
        },
      },
    },
  },
  'services/core/story-docs/parts-button.json': {
    components: {
      'parts-button': {
        name: 'Button',
        import: "import { Button } from './Button';\nimport { fn } from '@soroe/soroe/test';",
        stories: {
          'parts-button--primary': {
            snippet:
              'const Primary = () => (\n  <Button\n    label="Add to cart"\n    onClick={fn()}\n  />\n);',
          },
          'parts-button--danger': {
            snippet: 'const Danger = () => <Button label="Empty" tone="danger" />;',
          },
        },
      },
    },
  },
};
export const ADDRESS = 'https://parts.example/catalog/';

/** Answers as the server of the catalog does, and gives back what was there before. */
export function serveCatalog(files: Readonly<Record<string, unknown>> = FILES): {
  asked: string[];
  stop: () => void;
} {
  const before = globalThis.fetch;
  const asked: string[] = [];
  const answer = (input: string | URL | Request): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    asked.push(url);
    if (!url.startsWith(ADDRESS)) return Promise.reject(new TypeError('no answer'));
    const file = files[url.slice(ADDRESS.length)];
    return Promise.resolve(
      file === undefined ? new Response('<!doctype html>', { status: 404 }) : Response.json(file),
    );
  };
  globalThis.fetch = Object.assign(answer, { preconnect: before.preconnect });
  return {
    asked,
    stop() {
      globalThis.fetch = before;
    },
  };
}
