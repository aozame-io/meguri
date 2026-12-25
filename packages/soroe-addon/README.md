# @meguri-dev/soroe-addon

Screen flows in a [Soroe](https://github.com/aozame-io/soroe) catalog. Each `*.flow.json` file gets a page where the real
stories stand on a map, with the moves between them, to edit, try out and comment on.

```sh
bun add -d @meguri-dev/soroe-addon@alpha   # or npm i -D, pnpm add -D, yarn add -D
```

```ts
// soroe.config.ts
import { defineConfig } from '@soroe/soroe';

export default defineConfig({ addons: ['@meguri-dev/soroe-addon'] });
```

- **In `soroe dev`** the map can be changed: move the screens, draw lines between them, choose another story for one, and
  write comments. “Save” writes the `*.flow.json` file, and its form stays the one that
  [Story Flow](https://github.com/zigbang/storybook-addon-story-flow) reads.
- **In a built catalog** there is no server to save with. The map is only looked at there, with the comments in the file.
- **“Try the screens”** goes from one story to the next as the lines say, along one scenario if the file has some.
- When somebody else changes the file, the page follows. With something unsaved it asks first, and never writes over it.

| Option     | Default              | What it is                                        |
| ---------- | -------------------- | ------------------------------------------------- |
| `flowGlob` | `src/**/*.flow.json` | Where the files are, from the root of the project |
| `author`   | `user.name` of git   | The name on the comments that are written here    |

The editor brings Preact and Soroe UI with it, so the catalog can use any framework. It takes the place of
`@soroe/addon-flow`: use one of the two, as both make a page of the same files. It has no diagrams from play functions.

## Licence

MIT
