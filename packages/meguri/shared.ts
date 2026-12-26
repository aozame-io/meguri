/** The frameworks that build.ts and pack.ts write for, and the class names in the package. As in `@najimu/ui`. */

/** The condition of `#jsx` in package.json → where the framework's JSX runtime is. */
export const SOURCES = { preact: 'preact', react: 'react', hono: 'hono/jsx' } as const;
export type Framework = keyof typeof SOURCES;
export const FRAMEWORKS = ['preact', 'react', 'hono'] as const satisfies Framework[];

/** `btn` in button.module.css → `meguri-ui-button-btn`; the file's name is not said twice. Not `najimu-`: Najimu has a `panel` of its own, and `@meguri-dev/core` a `meguri-play` */
function fixedName(file: string, name: string): string {
  return name === file || name.startsWith(`${file}-`)
    ? `meguri-ui-${name}`
    : `meguri-ui-${file}-${name}`;
}

/** Renames the classes in the selectors of a CSS Module, and gives the map for the script. */
export function fixNames(file: string, css: string): { css: string; names: Map<string, string> } {
  const names = new Map<string, string>();
  const fixed = css.replaceAll(/\/\*[\s\S]*?\*\//gu, '').replaceAll(/[^{};]+(?=\{)/gu, (selector) =>
    selector.replaceAll(/\.(?<name>-?[a-z_][\w-]*)/giu, (_, name: string) => {
      names.set(name, fixedName(file, name));
      return `.${fixedName(file, name)}`;
    }),
  );
  return { css: fixed, names };
}
