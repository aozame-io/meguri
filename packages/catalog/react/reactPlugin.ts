import type { BunPlugin } from 'bun';

const find = (name: string): { path: string } => ({
  path: Bun.fileURLToPath(import.meta.resolve(name)),
});

/**
 * Gives the stories and the editor React, as an app does that imports `meguri/react`. The stories say
 * `/preact`, and the names with `#` are chosen by a condition that a catalog cannot set.
 */
const plugin: BunPlugin = {
  name: 'meguri-react',
  setup(build) {
    build.onResolve({ filter: /^(?:meguri|@najimu\/ui)\/preact$/u }, ({ path }) =>
      find(path.replace(/preact$/u, 'react')),
    );
    build.onResolve({ filter: /^#najimu-ui$/u }, () => find('@najimu/ui/react'));
    build.onResolve({ filter: /^#icons$/u }, () => find('@najimu/icons/react'));
    build.onResolve({ filter: /^#jsx$/u }, () => find('../../meguri/src/runtime.react.ts'));
    build.onResolve({ filter: /^#hooks$/u }, () => find('react'));
    build.onResolve({ filter: /^#jsx\/./u }, ({ path }) => find(path.replace('#jsx', 'react')));
  },
};
export default plugin;
