# Components and layout

For designing screens: layouts that adapt, components that are changed in one place, named colors, and sizes and CSS for whoever builds it.

## Auto layout

A frame with auto layout arranges what lies in it, and is as large as that. Write more on a button, and the button and the frame around it grow, and what is beside it makes room. Use it for cards, buttons, lists and whole screens.

### Making a frame

- **Around shapes that are there**: choose them and press Shift+A. The frame goes around them as they stand.
- **An empty one**: take “Frame, auto layout” from “Screens” in the list of shapes, and drag shapes into it.
- **From a container**: choose it, and give it a “Direction” under “Auto layout” in the format panel.

Change the order in the frame by a drag or with the arrow keys. The format panel has the gap, the padding, and where things stand.

### Width and height

“Width by” and “Height by” say how long each side of a shape is:

| Choice          | The side is as long as                          | For                              |
| --------------- | ----------------------------------------------- | -------------------------------- |
| Fixed           | You made it                                     | Every shape                      |
| Fit the content | The text, or what lies in the frame             | Frames, and shapes with a text   |
| Fill the frame  | The room in the frame; several of them share it | Shapes in a frame, if not turned |

Pull a side by hand, and it becomes fixed. “Limit how small and large it gets” sets a least and a most length.

### Lines, grids and free places

- **Wrap like a list of tags**: choose “Wrap into several lines”. The frame needs a fixed width, or a most width.
- **Cards in a grid**: let the frame wrap, let the cards fill the frame, and give them a least width. As many as fit stand in a line.
- **Columns of the same width**: choose “Grid” as the direction. Set how many columns there are, and how many a shape goes over.
- **Place one thing freely**: for a badge on the corner of a card, choose “Place freely, outside of the auto layout”.
- **Texts of different sizes on one line**: for a price and its currency, choose “First lines of the texts”.

## Components

A component is a shape that you use in many places, such as a button or a card. Change the component, and all its copies change with it, on every page.

1. Choose a shape or a frame and press Ctrl+Alt+K, or “Make a component” in the menu “Order and groups”.
2. Make copies with Ctrl+D or by pasting. You can also take them from “Components” under “Assets” on the left.
3. Change the component, and the copies follow.

Change a copy, and only that copy changes. The other parts of it still follow the component. A button with a text of its own still takes a new color, for example.

With a copy chosen, the format panel shows the component, takes back what the copy has of its own, or detaches the copy.

### Variants

For differences such as a button that can be pressed and one that cannot, make variants. Choose the component and press “Add a variant”. A second one appears below it, which you name and change. With a copy chosen, the panel switches between them, and the copy keeps what you changed in it, such as its text.

When variants differ in more than one thing, such as the state and the size, give them properties. Choose a variant, type a name into “New property” and press the plus sign. The panel of a copy then has a list for each. You do not need every combination: a copy becomes the variant that is most like it.

### What copies can change

You can say what may be different in the copies, so that nobody has to look for it. Choose something in the component, and type a name under “What copies can change”:

- **Its words**: each copy has a field with that name, such as “Label”.
- **Show or hide it**: each copy has a check box, such as “Badge”.
- **Another component here**: each copy chooses its own icon, for example.

For a frame there is also “Copies put in here what they like”. “Description” and “Web page about it” tell others how the component is meant.

### Components that react

A component can react while you [try the screens](screens.md#screen-flows), as a switch does. Choose a variant and say in the panel what it becomes “When pressed” and “Under the pointer”. For a switch, let “Off” become “On” when pressed, and “On” become “Off”.

A finger is never over something, so do not hide anything important there.

## Styles

A style is a color, a text or a length with a name. Use it in many places, change it once, and all of them change, on every page.

- **Make one**: choose a shape, and press the plus sign under “Styles” in the format panel. It can be of the fill, the line, the color of the text, or the text.
- **Use it**: choose other shapes, and choose the style in the same place. Colors with a name are also in the window that chooses a color.
- **Change it**: choose nothing, and the panel lists all styles. Rename and delete them there too.
- **Clean up**: “Nearly a style” lists colors that look like a style but do not go by it. “Use the styles for all” makes them do so.

### Lengths, words and switches

- **Lengths** are for the width, the height, the corner radius, the line width, the opacity, the gap and the padding. Point at the field of the number and press the “#” button.
- **Words** are what shapes say. Change them once, and every button that says “Order” says “Buy”.
- **Shown or hidden** is a switch for all that goes by it, such as the badges of a sale.

### Modes

A mode is another set of values for the styles. With modes, one drawing can have a dark theme, another language, or the brand of each customer.

1. Choose nothing, and add a mode with the plus sign beside “Styles”.
2. Choose it under “Mode”, and change values in the list. They are changed for this mode only.
3. Choose a frame, and take a mode under “Mode in here”. Two copies of a screen show the day and the evening, or English and German, side by side.

### The colors of what is chosen

You can change the colors of a card or a page all at once, also without styles. Choose several shapes, or a frame with others in it, and the format panel lists the colors in them. Change one, and it changes in all places.

Every color opens with its code on top. Paste `#1f5fbf`, `rgb(31 95 191)`, `hsl(…)` or `oklch(…)` there. Chrome and Edge also have “Pick from the screen”.

## Kits: components of other drawings

Keep the components of your team in one drawing, and use them in others. In the next drawing, open that file with the folder button of “Kits”, under “Assets”.

- **Use one**: press a component of the kit, or drag it onto the page. It works like one of the drawing's own. Styles can be used too.
- **Update**: when the kit has changed, open its file again. What you changed in the copies stays.
- **Remove the kit**: press its bin button. Its copies stay as normal shapes.

A drawing holds a copy of its kits, so it opens without their files. Nothing changes in it until you open the kit again.

## Catalogs: the real components of a design system

You can put the components of a catalog on the page that [Soroe](https://github.com/aozame-io/soroe) or [Storybook](https://storybook.js.org/) has built. They are the real ones, not pictures of them.

Open a catalog under “Assets”. “Try a sample” opens a published one.

- **On the web**: type the address of the catalog into the field and press “+”.
- **From your computer**: choose the folder that the build has written, or a ZIP of it, with “Folder”. It works without a network. After another build, choose it again.

Then:

- **Place one**: press a component, or drag it. You can also look for a story, such as “Button: Danger”.
- **Change it**: choose it, and set its story and its props in the panel.
- **Use it**: double-click it. A press beside it ends that.
- **Take its code**: press “Copy the code”.

::: tip Use a published catalog in a drawing for others
The file of a drawing holds no copy of a catalog. Components from your computer are boxes with their names for others, until they take in the same catalog.
:::

## Measures and CSS

Whoever reviews or builds what was drawn can read sizes and CSS from it. Choose “Measures and CSS” in “More tools” of the bar. It is also there where the drawing is only looked at.

- **Place and size**: choose a shape.
- **The distance to another shape**: hold Alt and point at it, or choose both.
- **CSS**: press “Copy CSS”. “Colors” writes the colors as `#1f5fbf`, `rgb()`, `hsl()` or `oklch()`.

The CSS is a beginning for the code, and not a copy of the drawing. Take a shape that is no box, such as a rhombus, along as an SVG.

### Notes for whoever builds it

Who draws can leave word in the same panel. All of it is saved in the file, and no picture has it.

- **Ready to build** puts a sign on the corner of the chosen shapes. With nothing chosen, the panel lists them.
- **Note** is a text about the shape. It can also show the size or the fill, which go along with each change. A press on the sign at the corner opens it.
- **Keep on the drawing** leaves the distance between two chosen shapes there.

## Fine points

### Layout

- A frame cannot fit what fills it. When you choose “Fill the frame” along its direction, the frame becomes fixed there.
- 0 is no limit in “Limit how small and large it gets”.
- When the frame gets another size, a shape that is placed freely goes by what you chose under “With the container”.

### Copies and variants

- When you make a component of several things, they become a group. A component cannot hold a copy of itself.
- Where a copy stands, how it is turned, and whether it is hidden or locked is never taken from the component. Give a copy the same value as the component, and it follows the component there again.
- When a component is deleted, or cut and pasted, its copies stay as normal shapes.
- Variants do not follow each other. To change a color in all of them, let them share a style.
- What was pressed stays that way until you start again. What the pointer does ends when it leaves. A line that begins at a copy leads on when it is pressed, instead of changing it.
- While you edit, a component has a sign and its name over it. Pictures and prints do not have them.

### Styles and colors

- Give a shape another color or length by hand, and it goes by the style no longer. A deleted style leaves everything as it looks.
- Styles belong to one drawing. What you copy into another one keeps only its look.
- In the dark theme each color becomes one that suits dark paper. To choose it yourself, use “In the dark theme” under a color of the list. The CSS and a `.drawio` file then say `light-dark(…)`.
- A width or a height that goes by the content or by what is around cannot have a style.
- The colors of what is chosen are not listed where there are more than 24 colors or 2,000 shapes.
- A kit has the values of the mode that its drawing was saved in. What it uses from other kits becomes normal shapes and colors. A `*.flow.json` file does not keep kits.

### In a catalog

- A catalog has to be readable from other sites (`Access-Control-Allow-Origin`), as on GitHub Pages. `soroe dev` can be read from pages on the same machine only.
- Components run in a sandboxed `<iframe>` that cannot reach the page around it. An address that only a file names is never loaded by itself.
- Props that take functions, lists or elements cannot be set. Texts cannot have emoji and some symbols. The panel says so when a text would be dropped.
- A component has its own size, until you give it another one.
- A newer catalog is used the next time the drawing is opened. The panel says so when a story or a prop is gone.
- Pictures and prints show the components themselves only where the editor is a page of that catalog. Elsewhere there is a dashed box with the name and what was set.
- Where the editor has the same origin as the catalog, a story that needs `localStorage` fails. Catalogs made with Soroe before 0.1.0-alpha.10 do not say how large a component is, and take only Latin letters and digits.

### CSS and draw.io

- In the CSS, auto layout is `flex`, and a color or a text with a style has the name of that style beside it. A border is drawn on the edge of a shape here, and within it in CSS.
- A `.drawio` file keeps auto layouts, components and styles. In draw.io everything looks the same, but nothing moves by itself, and copies do not follow.
