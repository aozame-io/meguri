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
  write comments. The components of the catalog are listed with the shapes, to be put on the map, and the panel changes
  their props for this one place, in any language. “Save” writes the `*.flow.json` file, and its form stays the one that
  [Story Flow](https://github.com/zigbang/storybook-addon-story-flow) reads.
- **In a built catalog** there is no server to save with. The map is only looked at there, with the comments in the file.
  With the option `tryOut` readers can change it as well, until they close the page.
- **“Try the screens”** goes from one story to the next as the lines say, along one scenario if the file has some.
- **Pictures and prints** of the map show the stories as they are on it, once they have been in sight.
- **One scenario** can be chosen above the map: what it does not pass is drawn faintly. **The list below the map** has
  every screen and move in words, with links to the stories. A screen without a story says why, if the file has a
  `noStoryReason`.
- When somebody else changes the file, the page follows. With something unsaved it asks first, and never writes over it.

## Diagrams from play functions

The generated docs page of a component ends with a diagram when its stories have play functions. The addon plays them,
and each new look of the page becomes a screen. The lines say what was typed and pressed. There is nothing to write.

- It is a flow like the others: move the screens, add lines and notes, comment, and try it. “Save” writes it beside the
  stories: `Form.stories.tsx` has `Form.plays.json`. Commit that file.
- It is made anew each time from the stories. Places, names, comments and what you added stay, and what you deleted does
  not come back. A screen that the stories no longer show goes, unless something of yours hangs on it.
- When a play function fails, a note over the diagram says which one and why.
- `parameters: { flow: { screen: { width: 1280, height: 800 } } }` sets the size of the screens, which are else 390 wide
  and as high as the stories need. `{ flow: { disable: true } }` leaves the diagram out.

## Options

| Option      | Default              | What it is                                                          |
| ----------- | -------------------- | ------------------------------------------------------------------- |
| `flowGlob`  | `src/**/*.flow.json` | Where the files are, from the root of the project                   |
| `playsGlob` | all folders          | Where the saved diagrams of play functions are, for a built catalog |
| `tryOut`    | `false`              | In a built catalog, the maps can be changed too. Nothing is saved   |
| `author`    | `user.name` of git   | The name on the comments that are written here                      |

The editor brings Preact and Najimu with it, so the catalog can use any framework. It takes the place of
`@soroe/addon-flow`: use one of the two, as both make a page of the same files.

## Licence

MIT
