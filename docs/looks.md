# Colors, letters and motion

How to change the look of shapes, lines and texts. Choose what you want to change, and use the format panel on the right.

## Soft colors

In the app, the shapes and lines of a new drawing have soft colors by what they stand for:

- **Violet**: a step
- **Yellow**: a choice
- **Green**: a place where things are kept
- **Gray**: a frame around others

For black and white, choose nothing and switch off “Soft colors for shapes and lines” in the format panel. The whole drawing turns black and white, and so do the next ones that you begin. Switch it on again, and the soft colors are back. Colors that you chose yourself stay as they are either way.

Files of `.drawio`, `.mmd` and `.sql` open in black and white.

## Lines and corners

“Line and corners” in the format panel has more about the line around a shape:

- **Where the line lies**: on the edge, inside of it or outside of it.
- **Corners, and ends of dashes**: round, square and others.
- **Length of dashes and gaps**: round ends with a length of 0 give a row of dots.
- **Drawn with**: ink, a pencil, a brush, chalk, spray and others.
- **Width along the line**: thinner or wider on its way. Press “Pull it on the drawing” to set it with handles.
- **Wavering**: a line as from a hand that trembles.
- **Paints over the line**: gradients, patterns and pictures.

A rectangle can also have a width for each side and a radius for each corner. A line between shapes has “Drawn with”, “Width along the line”, “Wavering” and “Paints over the line” under “More about the line”.

## Corners and shadows

- **Round the corners**: choose “Rounded corners”, and set the “Corner radius” in pixels. A large one, such as 999, makes a pill.
- **Give a shadow**: choose “Shadow”, and set its color, its opacity, how far it lies to the right (X) and below (Y), and its blur.

## Changing the form of a shape

You can also change how long the tail of a speech bubble is, or how broad the head of an arrow. Choose one shape, and small diamonds stand where it can be changed. Pull one.

For numbers, use “Details of the form” in the format panel. It is for all chosen shapes at once, and also has:

- **Corners and inner radius** of a polygon or a star. A smaller inner radius makes a sharper star.
- **Angles** of a pie, an arc and a piece of a ring, and the slope of an isometric cube.
- **Gap to the lines**: lines end a little before the shape.
- **Glass shine**: a light over the upper half of the fill.
- **Second edge inside**, for rectangles and rhombuses.

## Letters

Under “Text” in the format panel, set the font, size and color, and make a text bold, italic, underlined or struck through.

- **Only a part of a text**: choose some letters while you write, and use the buttons beside the field. “As the rest of the text” takes it back.
- **Room between lines**: use “Line height”. 1.2 is the usual, and 1.6 or so reads well in longer texts.
- **Room between letters**: use “Letter spacing”. Less than 0 takes some away.
- **Away from the edges**: use “Room at the sides” and “Room above and below”.

A text is as wide as its longest line. Pull a side of it, and it keeps that width, where its lines break.

### Other fonts

Press the button beside the font:

- **Open a font file…** puts the font into the drawing. It is the same then for whoever opens it, and in pictures and prints. The file can be a TTF, OTF, WOFF or WOFF2 of up to 30 MB.
- **List the fonts of this computer**: in Chrome and Edge. The drawing keeps only the name, until you press “Put “…” into the drawing”.
- **Another font…** takes one that is not in the list, such as one of Google Fonts, by its name or its web address.

::: warning Check the license of a font before you give a drawing to others
With the font in it, you pass the font on too.
:::

### Where the text stands

- **Outside of the shape**: “Place of the text” puts it on the shape or on one of the eight places around it, which suits icons and pictures.
- **Downwards**: “Direction” has lines that go down, from the right to the left, or upwards on their side.
- **Along the outline**: choose “Along the line” under “Direction”, and say where with “Place on the line”. The text of a line between shapes can have it too.
- **In one line**: switch off “Break long lines”.
- **A color or a line around the text alone**: use “Behind the text” and “Frame of the text”.

### Room for the text

- **A text that is too long**: under “Without room”, choose “Smaller letters” or “End with ‘…’”.
- **Both edges even**: use “Align both edges”.
- **Paragraphs**: there are “Paragraph spacing”, “Indent of paragraphs” and “Lines of like length”.
- **Aligned to the pixel**: “No room above and below” cuts the box of the text to its letters.
- **Forms of letters**: there are “Case”, “Kind of underline”, “Weight”, “Forms of the letters” and “Axes of the font”.
- **Letters as in a logo**: “Make the letters a shape” under “More about the text” gives a shape whose points can be pulled and painted. You can no longer type into it, so keep a copy.

### Lists

“List with dots” and “List with numbers” under “Text” are for all lines, and while you write, for the chosen ones. You can also begin a line with `-` or `1.` and a space.

- **The next point**: press Enter. In an empty point it ends the list.
- **A step in or out**: press Tab or Shift+Tab.
- **A new line in the same point**: press Shift+Enter.
- **Take the sign away**: press Backspace at the start of the line.

### Texts that are hard to read

“Text” shows how well the chosen text stands out from what is behind it. “Fix the color” makes a color only as much lighter or darker as it needs. With nothing chosen, “Hard to read” lists all such texts of the page, and fixes them at once.

## Gradients and patterns

The plus sign of “Paints over the fill” in the format panel adds a paint on top of the fill, up to eight.

- **Gradients** go across, from the middle outwards, around the middle, or as a diamond. Press “Pull it on the drawing” to set the direction, the reach and the places of the colors by hand.
- **Patterns** are dots, lines, a grid, checks and grain, with a color, a gap and a thickness.
- **A picture** fills the shape, is shown as a whole, is stretched, or lies side by side.
- **Another shape** of the page covers this one. Change that shape, and the pattern changes too.

The eye hides a paint, and the arrow changes the order. “Paint opacity” is for one paint as a whole.

## More shadows, blurs and mixing colors

The plus sign of “Effects and mixing” adds an effect, up to eight.

- **Shadows, and shadows inside** have a color, an opacity, a place, a blur and a spread. With one inside, the shape looks pressed in.
- **A blur** is for all of the shape, with its text.
- **Blur of what is behind, and Glass** are for cards that things are seen through.
- **Rough edge** looks like chalk or torn paper.

“Mix with below” says how the colors mix with those of the shapes below, such as multiply or screen.

## Hand-drawn shapes

“Hand-drawn” draws a shape or a line with strokes that are a little uneven. Under “Filling”, choose hatched, cross-hatched, a zigzag, dots, solid and others.

## Style rules

Rules change the look of things by their data. You can make a service red while its `state` is `down`, for example. It turns back once its data says otherwise.

1. Choose nothing, and press “Edit the rules…” in the format panel.
2. Name a piece of data and a condition, such as `state` is `down`. `label` and `link` stand for the text and the link.
3. Choose the colors of the fill, the line and the text, and whether it is dashed or bold.

“Colors by number” gives each number between two ends a color. “Add a legend to the page” draws what the colors mean. Where two rules set the same thing, the upper one wins.

## Formulas

A text can have formulas in it. Choose nothing, and switch on “Formulas” in the format panel.

| Written as            | What it is                                                            |
| --------------------- | --------------------------------------------------------------------- |
| `\(a^2 + b^2\)`       | TeX in the line                                                       |
| `$$\frac{a}{b}$$`     | TeX on a line of its own; also between `\[` and `\]`                  |
| `` `sum_(i=1)^n i` `` | [AsciiMath](https://asciimath.org) in the line, between two backticks |

Pictures and prints show the formulas too.

## Shapes that move by themselves

Choose under “Motion” in the format panel:

- **How it comes**: it fades in, rises, slides, drops or grows into place.
- **How it goes, or draws the eye**: it fades out, turns around, grows and shrinks, goes to and fro, shakes or blinks.
- **Draws its line**: its outline is drawn little by little.

You also say how long that lasts, and whether it happens once, again and again, or there and back. A line between shapes has a “Motion” too, and can draw itself from its start to its end.

Nothing moves while you edit. It moves in “Try the screens”, when you [present the pages](slides.md#presenting-the-pages), and in a [GIF, a video or an SVG](export.md).

### Setting the times

“Edit the times…” opens the timeline below the drawing. It has a row for each shape that moves, with keys for the place, size, turn, opacity and more of the chosen one.

1. Move the slider to a time.
2. Type a value in “Motion”, or switch on “Record what I move” and move the shape on the drawing. It becomes a key at that time.
3. Press “Play the motions” to see it.

Drag a key to another time, or press the left and right arrow keys on it. Delete takes it away. “Speed” says how the shape goes on to the chosen key.

## Fine points

### Which things get soft colors

- Shapes from the list have them, and what “Insert from text” draws. Templates with colors of their own keep those.
- A drawing that is there already keeps its colors, and what you add to it looks the same way.
- The form of a shape says the same as its color, so nothing is lost in a black-and-white print.
- The text of a drawing says nothing about the soft colors. Colors that a text gives with `style` or `classDef` are used as they are.

### Lines and forms

- A line outside of the edge leaves the shape its size. A side with a width of 0 has no line.
- You can write dashes and gaps as a row, such as `18 8 2 8`. Corners that are sharper than “Pointed from” are cut off.
- A line that is a form of its own, such as a pipe or a wide arrow, has no “Drawn with” and the like. Shapes that look hand-drawn have the usual line only.
- The corner radius stays the same when the shape gets another size, and is never more than half of the shorter side. Until you change the number, corners go by the size of the shape. Smooth corners start to bend earlier, and have no visible start.
- Escape takes the pull of a diamond back, as long as you hold it.

### Fonts

- With a font in it, the file of the drawing gets larger. A link, an SVG and HTML get only the letters that the drawing writes: one with 100 different Japanese letters mostly fits into a link. Only TTF and OTF files can be cut down like this.
- Whoever opens the link and types another letter sees that one in another font, until they open the file of the font.
- What the file says of its license is kept: a font that may not be cut goes along whole, and one that may not be passed on is left out.
- When only the name is kept, a computer without that font takes another one, and lines may break elsewhere. “Serif” and “Monospaced” leave the font to each computer too.
- When a drawing that you open has a font of another site, the editor names the site and asks before it loads it.
- PowerPoint files only name the font. The [tool for AI](./ai.md) draws only fonts from TTF and OTF files.

### Texts

- What you set in the format panel is for the whole text, and takes the place of what its parts had.
- A lane has its title in its head, so it has no place to choose.
- A text along a line is one line. A closed outline begins at the middle of its lower side, so 50 % is at the top. For words on the inside at the bottom of a circle, choose the other side and 0 %.
- A shape that is as high as its text grows instead of making the letters smaller, up to the most lines. While you write, all of a cut text is there.
- “Case” only changes how the letters look, and not what you typed. Other forms of letters go by their OpenType names, such as `ss01`, and axes are written as `wdth 80, slnt -5`.
- Letters that became a shape have one color, that of most of them.
- Contrast goes by the guidelines for the web (WCAG 2): AA from 4.5 on, AAA from 7 on, and less for large letters. What lies on a picture or a gradient is not judged.

### Paints and effects

- Paints, shadows and other effects are for shapes with one form. Tables, lanes and pictures only have the blur and the mixing. A hand-drawn shape has its strokes instead of paints.
- With Shift, a gradient turns in steps of 15 degrees.
- When the shape of a pattern is hidden, the pattern stays. When it is deleted, the pattern stays as a picture of it.
- “Blur of what is behind” and “Glass” make a fill that hides everything half as strong. A picture without a background is not seen through there. Real screens and components of a page are not blurred.
- “Measures and CSS” has the paints as one `background`. CSS has no words for another shape as a pattern, turned dots and checks, and a diamond with another middle or reach: these stand straight, or are left out. A picture is called `picture.png` there: put your own file in its place.

### Rules

- Texts are compared without regard to capitals. “Is less than” and the like only match numbers, and `50%` is not one.
- What does not have the data counts as empty, so “is not” and “is empty” match it too.
- The first 100 rules of a page count. A legend does not follow later changes of the rules.

### How formulas are drawn

- [MathJax](https://www.mathjax.org) draws them. The app has it already. In an app of your own, the editor [takes it as a prop](editor.md#mathjax).
- A formula has the color and the size of the text around it, and is never broken over two lines. While you write, and when MathJax cannot read it, you see what is written.
- TeX has the commands of AMS, `\ce` for chemistry, `\cancel` and `\boldsymbol`. There is no `\newcommand`, `\href` or `\color`.
- Formulas are drawn as shapes and need no font. Only letters that MathJax has no shapes for, such as Japanese ones, are in a font of the reader's.

### Motions

- The ends of a line that are on a shape go along with it.
- Without “Record what I move”, you change the shape itself, and its motion goes along.
- For a person whose system asks for less motion, everything stands where its motion ends.
- A GIF and a video show up to 20 seconds. Other pictures and paper show the shapes where they are drawn.
- “Copy CSS” writes the motion as `animation` with its `@keyframes`. It and the kind “HTML/CSS/JS” leave out a line that draws itself.

### In draw.io

A `.drawio` file keeps all of these looks. In draw.io you see them like this:

- **The same**: shadows, lists, formulas, rules.
- **As a usual line or text**: what “Line and corners” has more, line height and letter spacing, how a text is fitted in, a text along a line.
- **Not at all**: what you add with “Effects and mixing”.
- **A little different**: hand-drawn shapes are sketches there, with other strokes.

Rules made in draw.io can also change the width of a line, the rotation and more. The window of “Edit the rules…” names what they change, and it is drawn. Pictures, the border of a text, and an opacity of the fill, the line or the text alone only stay in the file.
