# Components and layout

For designing screens: layouts that adapt, components that are changed in one place, named colors, and sizes and CSS for whoever builds it.

## Auto layout

A frame with auto layout puts what lies in it side by side or from top to bottom, and is as large as that. Write more
on a button, and the button, the frame around it and everything beside it make room. Use it for cards, buttons, lists
and whole screens.

There are three ways to a frame:

- Take “Frame, auto layout” from the screens in the list of shapes, and drag shapes into it.
- Choose shapes on the page and press Shift+A, or “Frame with auto layout” in the menu “Order and groups”. The frame
  goes around them where they stand, and takes over their direction and the gap between them.
- Choose a container, and give it a “Direction” under “Auto layout” in the format panel.

Drag a shape in the frame to change the order, or press an arrow key. What is dropped on the frame goes to the place
where the pointer is. The panel has the gap, the padding, and where things stand when there is room to spare.

“Width by” and “Height by” say how long each side of a shape is:

| Choice          | The side is as long as                          | For                              |
| --------------- | ----------------------------------------------- | -------------------------------- |
| Fixed           | You made it                                     | Every shape                      |
| Fit the content | The text, or what lies in the frame             | Frames, and shapes with a text   |
| Fill the frame  | The room in the frame; several of them share it | Shapes in a frame, if not turned |

Pull a side by hand, and it becomes fixed. A frame cannot fit what fills it: when you choose “Fill the frame” along its
direction, the frame becomes fixed there.

A side that fits the content or fills the frame can have a least and a most length: switch on “Limit how small and large
it gets”. 0 is no limit. A text with a most
width goes on in the next line there, if its text wraps.

“Wrap into several lines” lets a frame that is laid out side by side go on below when it has no more room, as a list of
tags does. The frame has to have a width for that: a fixed one, or a most width. For cards in a grid, let them fill the
frame and give them a least width: as many as fit stand in a line, and share it.

“Grid” as the direction puts the shapes into columns that are all equally wide. Choose how many there are, and how many of
them a shape goes over. “Fill the frame” makes a shape as wide as its columns.

“Place freely, outside of the auto layout” takes a shape out of the order: it stays where you put it, such as a badge on
the corner of a card. When the frame gets another size, it goes by what you chose under “With the container”.

In a frame that is laid out side by side, “First lines of the texts” lets texts of different sizes stand on one line, such
as a price and its currency.

A `.drawio` file keeps the auto layout in words of its own. In diagrams.net everything stands in the same place, and
does not move by itself.

## Components

A component is a shape that you use in many places, such as a button or a card. Change the component, and all its copies
change with it, on every page.

- Choose a shape, a frame, or several things, and press “Make a component” in the menu “Order and groups”, or
  Ctrl+Alt+K. Several things become a group.
- Every copy that you make of it from then on belongs to it: with Ctrl+D, by copying and pasting, or from the list
  “Components” under “Assets”.
- Change a copy, and only that copy changes. The other parts of it still follow the component.

While you edit, a component has a sign and its name over it, so that you can tell it from its copies. Of a variant you see
which one it is too. In a frame, where the name would lie on what is above, only the sign is there until you choose it. Pictures and prints do not have the names.

What you changed in a copy stays when the component changes. That goes for each value: a button with a text of its own
still takes a new color. If you give a copy the same value as the component, it follows the component there again.
Where a copy stands, how it is turned, and whether it is hidden or locked is never taken from the component.

With a copy chosen, the format panel shows the component, takes back what the copy has of its own, or detaches the copy.
With a component chosen, it has its name, and a button that makes it a normal shape again. The copies of a component that
is deleted stay on the page as normal shapes. So do those of one that you cut and paste.

A component can have variants, such as a button that can be pressed and one that cannot. Choose the component and press
“Add a variant”: a second one appears below it, which you name and change as you like. With a copy chosen, the panel has
a list of the variants. The copy becomes the one you choose and keeps what you changed in it, such as its text. A button
inside a copy of a card can be another variant than in the other cards. The variants do not follow each other: a new
color goes into each of them, or into a [style](#styles) that they share.

Say what may be different in the copies, so that nobody has to look for it. Choose something in the component, and type a
name in the panel under “What copies can change”:

- **Its words**: each copy has a field with that name, such as “Label”.
- **Show or hide it**: each copy has a check box, such as “Badge”.
- **Another component here**: for a copy of another component, such as an icon. Each copy of the card has a list of all
  components to choose from.

Things with the same name are changed together. For a frame there is “Copies put in here what they like”: what lies there in the
component is only what a new copy begins with, and later changes there do not go to the copies.

“Description” and “Web page about it” tell others how the component is meant. They see both when they choose a copy, and the
description when the pointer rests on it in the list.

Variants can differ in more than one thing, such as a button in two states and two sizes. Choose a variant, type a name
like “Size” into “New property” and press the plus sign. Each variant then has a name and a value for every property, and
the panel of a copy has a list for each. When you choose “Large”, the copy becomes the large variant that is most like it
in everything else, so a disabled button stays disabled if there is a large disabled one. You do not need a variant for
every combination.

Variants can react while you [try the screens](screens.md#screen-flows). Choose a variant and say in the panel what a copy of it
becomes “When pressed” and “Under the pointer”. For a switch, let “Off” become “On” when pressed, and “On” become “Off”.
What was pressed stays that way until you start again; what the pointer does ends when it leaves. A finger is never over
something, so do not hide anything important there. A line that begins at a copy leads on when it is pressed, instead of
changing it.

A component can hold copies of others, such as a card with a button in it, but not a copy of itself. A `.drawio` file
keeps components in words of its own. In diagrams.net the copies look the same, but do not follow the component.

## Styles

A style is a color, a text or a length with a name. Use it in many places, change it once, and all of them change, on every page.

- The colors that open beside “Fill”, “Line” and “Text color” have the colors with a name below them. A press on one lets the shape go by it,
  and “Make a style” gives the color of the shape a name.
- Choose a shape, and press the plus sign under “Styles” in the format panel to make a style of its fill, its line, the
  color of its text, or its text. A style of a text has the font, its size, and whether it is bold, italic, underlined or
  struck through. Its name can be typed at once.
- A length is for the width, the height, the corner radius, the line width and the opacity (in percent) of a shape, and for
  the gap and the padding of a frame that lays out what is in it. Point at the field of the number: the “#” button offers
  the lengths with a name, or makes one of the number. Another number lets go of it. A width or a height that goes by the
  content or by what is around has no such button. Chosen
  under “Words” of a shape, its number is the text. Let
  all cards go by one length, and change the room in them in one place.
- Choose other things, and choose the style in the same place.
- Choose nothing, and the panel lists all styles of the drawing. Change, rename or delete them there. The plus sign
  adds a color or a length.

In the [dark theme](editor.md#size-words-and-theme) each color becomes one that suits dark paper. To choose it yourself, switch on
“In the dark theme” under a color of the list, and pick one: a green brand may be amber there. Pictures for a dark page have
it too, the CSS says `light-dark(…)`, and so does a `.drawio` file, which diagrams.net understands.

Two more kinds of styles are not about the look:

- **Words** are what shapes say. Change them once, and every button that says “Order” says “Buy”.
- **Shown or hidden** is a switch for all that goes by it, such as the badges of a sale.

Give a shape another color or length by hand, and it goes by the style no longer. A deleted style leaves everything as it looks. The
copies of a [component](#components) go by the styles that the component goes by.

Styles belong to one drawing: what you copy into another one keeps its look, but not the style. To use them in several
drawings, make a [kit](#kits-components-of-other-drawings). A `.drawio` file keeps
them in words of its own.

“Nearly a style” lists the colors of the page that look like a style but do not go by it. A press lets them go by it, and
“Use the styles for all” does so for the whole list.

### Modes

A mode is another set of values for the styles: a dark app, another language, a brand of a customer. Choose nothing, and add
one with the plus sign beside “Styles”. It begins as everything is now. While it is chosen under “Mode”, what you change in the
list of styles is changed for this mode only. Choose “Standard” to go back.

A frame can be in a mode of its own, together with all that lies in it: choose it, and take one under “Mode in here”. Two
copies of a screen show the day and the evening, or English and German, side by side. What you drag into the frame takes its
values.

A [kit](#kits-components-of-other-drawings) has the values of the mode that its drawing was saved in.

### The colors of what is chosen

Choose several shapes, or a frame with others in it, and the format panel lists the colors in them: fills, lines, shadings
and texts, each with the number of places where it is. Change one, and it changes in all of them, so that a card or a whole
page gets another color at once, without a style. What goes by a style there goes by it no longer. The list is left out
where there are more than 24 colors or 2,000 shapes.

Every color opens with its code on top. Type or paste one there: `#1f5fbf`, `rgb(31 95 191)`, `hsl(…)` or `oklch(…)`. In Chrome and
Edge, “Pick from the screen” takes a color from anywhere on it.

## Kits: components of other drawings

A kit is a drawing whose components and styles are used in others. It is a file like any other: make the components of
your team in one drawing, save it, and open it in the next one with the folder button of “Kits”, under “Assets”.

- Press a component of the kit, or drag it onto the page. It is a copy, as one of the drawing's own components would be:
  you can change it, switch its variant and detach it.
- Choose a style of the kit for any shape, in the same place as the styles of the drawing.
- When the kit has changed, open its file again. All copies and all that goes by its styles take what is new, and keep
  what you changed in them. The file may have another name by then: the editor knows it by its pages.
- Remove a kit with its bin button. Its copies stay as normal shapes.

A drawing holds a copy of its kits, so its file is complete and opens without them, and nothing changes in it until you
update. To change a component of a kit, change it in the drawing that it comes from. What a kit uses from other kits
itself becomes normal shapes and colors. `.megu` and `.drawio` files keep kits; a `*.flow.json` file does not.

## Catalogs: the real components of a design system

A catalog that [Soroe](https://github.com/aozame-io/soroe) or [Storybook](https://storybook.js.org/) has built can be used
as a library of parts. Its components stand under “Assets”, beside the shapes, and in the drawing they are the real ones,
not pictures of them. There are two ways to one:

- **On the web:** type the address of the catalog into the field and press “+”. The address of any of its pages does.
- **From your computer:** choose the folder that the build has written, with “Folder”, or the same packed as a ZIP. The app
  keeps a copy, so it works without a network. After another build, choose the folder again: the new one takes the place
  of the old one, also in the drawings.

“Try a sample” opens a published catalog, to see what this is. Then:

- Press a component, or drag it onto the page. The search finds single stories too, such as “Button: Danger”.
- Choose it, and the panel has its stories and its props: texts, numbers, choices and check marks. Props that take
  functions, lists or elements cannot be set here.
- “Copy the code” gives the component with the props that it has in the drawing, for the code of the app.
- A double click lets you use the component itself, and a press beside it ends that.

- **Its code runs apart.** A catalog is a program from elsewhere, so each component is in a sandboxed `<iframe>` that
  cannot reach the page around it. An address that only a file names is never loaded by itself: the list says that
  the drawing has components from there, and you decide whether to open it.
- **A drawing holds no copy of a catalog.** Somebody who gets a drawing with components from your computer sees boxes with
  their names, until they take in the same catalog. For a drawing that others open, a published catalog is easier.
- **The catalog has to be readable from other sites** (`Access-Control-Allow-Origin`), as on GitHub Pages. `soroe dev` can be read
  from pages on the same machine only. A catalog at the same origin as the editor gets no storage, so a story that needs
  `localStorage` fails there.
- **Sizes:** what you put on the page takes the size of the component, and follows it while you set props, until you give it
  a size yourself. A component that fills its window keeps the width that it begins with. Catalogs made with Soroe before
  0.1.0-alpha.10 do not say how large a component is.
- **Texts:** the address of a story takes letters and digits of any language, spaces, `-`, `_`, marks such as `、。！？` and
  hex colors, but no other symbols and no emoji. The panel says so when a text would be dropped. It stays in the drawing and
  in the copied code. Catalogs made with Soroe before 0.1.0-alpha.10 take only Latin letters and digits.
- **A newer catalog** is used the next time the drawing is opened. The drawing holds only what was set, so all else follows
  the catalog. When a story or a prop is gone, the panel says so, and what was set stays in the file.
- **Pictures and prints** show the components themselves where the editor is a page of that catalog, once they have been in
  sight on the page that is open. Fonts from files, and pictures from other sites, are left out. Of a catalog at another
  address they show a dashed box with the name of the component and what was set: a browser lets no page look into a
  frame from elsewhere. Other programs show the box with the name.

## Measures and CSS

“Measures and CSS” in “More tools” of the bar opens a panel for whoever reviews or builds what was drawn. It is also there where
the drawing is only looked at.

- The panel has the place and the size of the chosen shape, and its place in the container that it lies in.
- Hold Alt and point at another shape to see on the drawing how far it is from the chosen one. For a shape in another one,
  that is the way to each edge.
- Choose two shapes to read the distance in the panel, also without a mouse.
- “Copy CSS” takes along the size, the colors, the border and the text. Auto layout is written as `flex`, a shape in
  another container has the sides that it is held to, and a color or a text with a style has the name of that style beside it.
- “Colors” writes the colors of the CSS as `#1f5fbf`, `rgb()`, `hsl()` or `oklch()`.

The CSS is a beginning for the code, and not a copy of the drawing: a border is drawn on the edge of a shape here, and
within it in CSS. A shape that is no box, such as a rhombus, says so in its first line; take that along as an SVG.

### Notes for whoever builds it

Who draws can leave word in the same panel. All of it is saved in the file, and no picture has it.

- “Ready to build” puts a sign on the corner of the chosen shapes. While nothing is chosen, the panel lists those that are ready on
  the page, and a press goes to one.
- “Note” is a text about the shape. A shape with one has a sign on its corner, and a press on the sign opens it, also where the
  drawing is only looked at. While the panel is open, all notes stand beside their shapes. The same text is under “Link and data”
  in the format panel. A note can also show some of the look, such as the size or
  the fill, which then goes along with each change.
- With two shapes chosen, “Keep on the drawing” leaves the distance between them there. It is always the one of now.
