# Colors, letters and motion

How to change the look of what is on the page: lines and corners, colors, shadows, letters, rules that color by data, formulas and motion.

## Soft colors

In the app, the shapes and lines of a new drawing have soft colors by what they stand for: a step is violet, a choice yellow, a place
where things are kept green, and a frame around others gray. This holds for shapes from the list, what “Insert from text” draws and templates
without colors of their own.

- The form of a shape says the same as its color, so nothing is lost in a black-and-white print
- With nothing chosen, “Soft colors for shapes and lines” in the format panel makes the whole drawing black and white, or soft again.
  Colors that you chose stay as they are, and undo takes it back. The app keeps the choice for the next drawing
- A drawing that is there already keeps its colors, and what is added to it looks the same way. Files of `.drawio`, `.mmd` and `.sql`
  are opened in black and white
- The text of a drawing says nothing about the soft colors. Colors that a text gives with `style` or `classDef` are used as they are

## Lines and corners

“Line and corners” in the format panel holds what is less often needed for the line around a shape. It is closed until you open
it, unless something in it is set.

- The line lies on the edge, inside of it or outside of it. Outside, the shape keeps its size and the line is added around it.
- The corners of the line are round, pointed or cut off. The ends of dashes are cut off, round or square.
- With dashes, you choose their length and the gap between them, or write a row of both, such as `18 8 2 8`. Round ends with a
  length of 0 give a row of dots.
- Pointed corners are cut off when they are sharper than “Pointed from”.
- “Drawn with” draws the line with ink, a pencil, a dry brush, chalk, spray or beads.
- “Width along the line” makes it thinner or wider on its way, from one place to the next. Each place has a position and a width in percent.
  “Pull it on the drawing” shows two handles at each place: the one on the line moves the place, and the one beside it makes the line wider
  or thinner there.
- “Wavering” lets the line go a little to both sides, as from a hand that trembles.
- “Paints over the line” puts gradients, patterns and pictures over its color, as over the fill.
- A rectangle can have a width for each side. A width of 0 leaves that side without a line.
- With “Rounded corners”, a rectangle can have a radius for each corner, and corners can be made smooth, so that they start to bend
  earlier and have no visible start.

A line between shapes has “Drawn with”, “Width along the line”, “Wavering” and “Paints over the line” too, under “More about the
line”. The paints go over its arrows as well. “Pull it on the drawing” works there too, for the widths
and for gradients. A line that is a form of its own, such as a pipe or a wide arrow, has none of them.

They are drawn in images and in the CSS of a shape as well, where CSS has a word for them. In a `.drawio` file they are kept under
names of this editor, and diagrams.net shows a usual line. Shapes that look hand-drawn have the usual line only.

## Corners and shadows

With “Rounded corners”, the format panel has the “Corner radius” in pixels. It stays the same when the shape gets another size, and
is never more than half of the shorter side. A radius of 999 therefore makes a pill. Shapes that say nothing of it are
rounded in proportion to their size, until you change the number. The corners of a lane go no further than its title.

With “Shadow”, choose the color, the opacity, how far the shadow lies to the right (X) and below (Y), and how soft its edge
is. “Measures and CSS” writes both as `border-radius` and `box-shadow`.

## Changing the form of a shape

Many shapes have measures of their own: how long the tail of a speech bubble is, how deep the lid of a cylinder, how broad the
head of an arrow. Choose one such shape, and small diamonds stand where these measures end. Pull a diamond, and the form
follows. A rectangle with rounded corners has one for its radius. Escape takes the pull back, as long as you hold it.

“Details of the form” in the format panel has the same measures in numbers, and sets them for all chosen shapes that have them.
It also has:

- “Corners” of a polygon or a star, from 3 to 60, and their “Inner radius”: 100% is a polygon, and less makes a sharper star. The
  polygon is among “Figures and signs” in the list of shapes
- the angles of a pie, an arc and a piece of a ring, and the slope of an isometric cube
- “Gap to the lines”, which lets lines end a little before the shape
- “Glass shine”, a light over the upper half of the fill
- “Second edge inside”, for rectangles and rhombuses

## Letters

A new text is ready to be written on, and is as wide as its longest line. Pull a side of it, and it keeps that width, where its
lines break. A text that you paste gets a width right away when its lines are long.

Under “Text” in the format panel, make the text of the chosen things bold, italic, underlined or struck through, and choose
its font, size and color. “Serif” and “Monospaced” leave it to each computer which font that is.

The button beside the font has more of them:

- **“Open a font file…”** puts a TTF, OTF, WOFF or WOFF2 file of up to 30 MB into the drawing and gives it to what is chosen.
  Choose several files for regular and bold. The font goes with the drawing: it is the same for whoever opens the file, in
  pictures and prints, and in the HTML that is built. The file gets larger by the font.
  A link, an SVG and HTML get only the letters that the drawing writes in it: a drawing with 100 different Japanese letters
  mostly fits into a link. Whoever opens the link and types another letter sees that one in another font, and the format panel
  says so, until they open the file of the font. Only TTF and OTF files can be cut down like this. What the file says of
  its license is kept: a font that may not be cut goes along whole, and one that may not be passed on is left out.
- **“List the fonts of this computer”** adds them to the list, in Chrome and Edge, once you allow it. The drawing then keeps
  only the name, and on a computer without that font another one takes its place, with lines that may break elsewhere.
  “Put “…” into the drawing” brings its files along.

Before you give a drawing to others, check that the license of the font lets you pass it on. PowerPoint files name the font,
but do not bring it along. Where there is no browser, only fonts from TTF and OTF files are drawn, by the
[tool for AI](./ai.md).

“Another font…” takes a font by its name: one of your device, one of Google Fonts, or one whose CSS or font file is at a web
address. The drawing keeps the address, so the font is the same for others, and a PNG or an SVG has its letters in it. To load a
font, the browser connects to that site. The editor therefore names the site and asks first when a drawing that you open has
such a font, and remembers your answer on this device.

“Line height” is how far it is from one line to the next, in text sizes: 1.2 is the usual, 1.6 or so reads well in longer
texts. “Room at the sides” and “Room above and below” keep a text away from the edges of its shape, as in a field or a cell. “Letter spacing” adds room between the letters, or takes some away when it is less than 0. Line height and letter spacing are part of a text
style. diagrams.net has neither of these two: it keeps them in the file, and draws the text as usual.

A part of a text can look another way. While you write, choose some letters: the buttons beside the field make them bold, larger, smaller or
another color, and “As the rest of the text” takes that back. With nothing chosen, they are for what you type next. What you
set in the format panel is for the whole text, and takes the place of what its parts had.

### Where the text stands

“Place of the text” under “Text” puts a text on its shape or on one of the eight places around it, which suits icons and pictures.
“Direction” writes it in lines that go down, as in Japanese and Chinese, from the right to the left for Arabic and Hebrew, or upwards on its side. Without “Break long lines”, a text stays in one line until you begin a new one.
“Behind the text” and “Frame of the text” give the text a color of its own behind it and a line around it.
A lane has its title in its head, so it has no place to choose.

“Along the line” under “Direction” lets the text of a shape go along its outline, as on a badge, and a check mark there does the same for the
text of a line between shapes. “Place on the line” says where: a closed outline begins at the middle of its lower side, so 50 % is at the top. You
also choose the distance, which may be less than 0, and the other side of the line. For words on the inside at the bottom of a circle, choose the other side and
0 %. The text is one line then, and goes on straight where an open line ends. diagrams.net shows it in the shape as usual.

“Make the letters a shape” under “More about the text” turns the letters into a shape whose points can be pulled, painted and combined like those of any other. It looks the same where the font is missing. A text on its own becomes that shape; in a shape with a fill or a line, the letters lie in it as one of their own. They can no longer be typed into, so keep a copy, or undo. All of them get one color, that of most of the letters.

### Room for the text

More things under “Text” say how a text goes with its shape:

- “Without room” says what happens to a text that is too long. It stands over the edge, unless you choose “Smaller letters”,
  which are as large as there is room for, or “End with ‘…’”. That one also takes the most lines there may be.
- “Align both edges” makes all lines but the last of a paragraph as wide as the text may be.
- “Paragraph spacing” is the room where a new line was begun by hand.
- “Case” shows the letters as capitals or small ones. The text itself stays as it was typed.
- “Kind of underline” makes the line under the letters a double one, dots, dashes or waves. Its thickness, distance and color can be
  chosen too.
- “Weight” goes from thin to black, as far as the font has them.
- “Indent of paragraphs” moves the first line of each paragraph in, and “Lines of like length” breaks a text so that its last line is
  not left with one word.
- “No room above and below” cuts the box of the text to the capitals of the first line and the foot of the last one, so that it can be
  aligned to the pixel.
- “Forms of the letters” turns on what a font has beyond its usual letters: figures of one width, fractions, small capitals and
  others by their OpenType names, such as `ss01`. “Axes of the font” is for variable fonts: `wdth 80, slnt -5`.

A shape that is as high as its text grows instead, up to the most lines. While you write, all of a cut text is there.
diagrams.net knows none of these: the file keeps them, and the text is drawn there as usual. A style of a text
keeps all but how it goes with its shape.

### Lists

“List with dots” and “List with numbers” under “Text” in the format panel put a sign before each line. While you write, the same
buttons beside the field do so for the chosen lines. Or begin a line with `-` or `1.` and a space, and the list is there.

- Enter begins the next point. In an empty one it ends the list.
- Tab puts a line one step further in, and Shift+Tab back out. The numbers there are letters, and dots become circles.
- Shift+Enter goes on below a point, without a sign.
- Backspace at the start of a line takes its sign away.

A `.drawio` file has them as the lists of HTML (`ul` and `ol`), which diagrams.net shows too. In the values of a drawing, a piece
of a text says `list: 'dot'` or `'number'`, and `depth` for the steps.

### Texts that are hard to read

Under “Text”, the format panel shows how well the chosen text stands out from what is behind it, by the guidelines for the web
(WCAG 2): AA from 4.5 on, AAA from 7 on, and less for large letters. “Fix the color” makes a color only as much lighter or
darker as it needs. With nothing chosen, “Hard to read” lists all such texts of the page, and fixes them at once. What lies
on a picture or a gradient is not judged.

## Gradients and patterns

“Paints over the fill” in the format panel puts gradients and patterns over the fill of a shape. The plus sign adds one on top
of the others, up to eight.

- A gradient goes across at any angle, from the middle outwards, around the middle, or as a diamond. It has two colors or more.
  Each has a place on the way, and with less than 100 % “Seen”, what is below shows through.
- “Pull it on the drawing” shows handles for it: one at the end, which turns it or says how far it reaches, one for the middle, and
  one beside the way for each color. With Shift it turns in steps of 15 degrees. Escape or a press elsewhere puts the handles away.
- Dots, lines, a grid, checks and grain have one color, a gap and a thickness. Grain looks as if by chance, but is the same each
  time.
- A picture fills the shape, is shown as a whole, is stretched, or lies side by side. “Size of each” says how large each one is then,
  and the angle turns it.
- “Another shape” covers the shape with another one of the page, with all that lies in it. Press “Choose on the drawing” and then that shape, or
  take it from the list. You set its size, its angle, the room between, and whether every other row or column stands half a step further.
  Changing that shape changes the pattern. When it is hidden, the pattern stays. When it is deleted, the pattern stays as a picture of it.
- “Paint opacity” is for one paint as a whole.
- The eye hides a paint, which keeps all that was set. The arrow puts it over the next one.

They are for shapes with one form, also those drawn with the pen, and not for tables, lanes and pictures. A hand-drawn shape has its strokes instead.
“Measures and CSS” has them as one `background`. CSS has no other shapes as a pattern and no turned dots and checks, so these stand straight there, and it leaves out a diamond with another middle or reach. A picture is called `picture.png` there, or by another ending: put your own file in its place.

## More shadows, blurs and mixing colors

“Shadow” in the format panel gives a shape one shadow, which diagrams.net shows too. “Effects and mixing” is for what goes beyond
that. The plus sign adds an effect on top of the others, up to eight.

- A shadow has a color, an opacity, a place, a blur and a spread, which makes it wider than the shape, or smaller.
- A shadow inside lies on the shape, along its edge, so that the shape looks pressed in.
- A blur is for all of the shape, with its text.
- “Blur of what is behind” is for cards that things are seen through, and “Glass” bends what is behind it at its edge too, and is lit
  there. Both make a fill that hides everything half as strong. “Changes along the way” lets a blur grow towards one side.
- “Rough edge” makes the edge uneven, as of chalk or torn paper.
- The eye hides an effect, and the arrow puts it over the next one.
- “Mix with below” says how the colors of the shape mix with those of the shapes below it, such as multiply or screen. The paper
  is left out, so that a picture without a background looks the same.

Most need a shape with one plain form. Tables, lanes and pictures only have the blur and the mixing. All of this is in images
and in the CSS of a shape as well. In a `.drawio` file it is kept under names of this editor, which diagrams.net does not show.
What lies behind a shape is drawn once more within it, over the color of the page: a picture without a background is not seen
through there, and real screens and components of a page are not blurred.

## Hand-drawn shapes

“Hand-drawn” in the format panel draws a shape or a line with strokes that are a little uneven. “Filling” says how the
inside is filled: hatched, cross-hatched, with a zigzag, with dashes or dots, or solid. Through all but the last, what lies
behind the shape can be seen. A shape is drawn the same each time, and its text stays as it is.

In `.drawio` files this is the sketch style of diagrams.net. The strokes are not the same ones as there. The gap, the angle
and the width of the lines of the filling, and how much the hand shakes, are taken from the file. The older comic style is
drawn as a plain shape.

## Style rules

Rules change the look of shapes and lines by their data: a service whose `state` is `down` turns red, and turns back once
its data says otherwise. With nothing chosen, “Edit the rules…” in the format panel opens the rules of the page.

- A rule names a piece of data and a condition, such as `state` is `down`, and says which fill, line and text color what
  matches gets, and whether it is dashed or bold. `label` and `link` stand for the text and the link.
- Texts are compared without regard to capitals. “Is less than” and the like only match numbers; `50%` is not one.
- What does not have the data counts as empty, so “is not” and “is empty” match it too.
- “Colors by number” gives each number between two ends a color, along two colors or more.
- Where two rules set the same thing, the upper one wins. The first 100 rules of a page count.

The rules only change what is drawn. The look you gave a shape stays in the file, and comes back when no rule matches.
“Add a legend to the page” draws what the colors mean, as shapes that no rule changes. A legend does not follow later
changes of the rules.

A `.drawio` file has the rules where diagrams.net has them. Rules made there can change more than this window offers, such
as the width of a line or the rotation, and can ask for a tag. The window names what else they change. It is drawn too,
except for pictures, the border of a text, and an opacity of the fill, the line or the text alone, which only stay in the
file.

## Formulas

A text can have formulas in it, written as in diagrams.net. [MathJax](https://www.mathjax.org) draws them. The app
has it already; in an app of your own, the editor [takes it as a prop](editor.md#mathjax).

With nothing chosen, “Formulas” in the format panel turns them on for the page. MathJax is loaded with the first page that
has them turned on. When it cannot be loaded, they stay as they are written.

| Written as            | What it is                                                            |
| --------------------- | --------------------------------------------------------------------- |
| `\(a^2 + b^2\)`       | TeX in the line                                                       |
| `$$\frac{a}{b}$$`     | TeX on a line of its own; also between `\[` and `\]`                  |
| `` `sum_(i=1)^n i` `` | [AsciiMath](https://asciimath.org) in the line, between two backticks |

A formula has the color and the size of the text around it, and is never broken over two lines. While you write on a shape,
you see what is written. What MathJax cannot read stays as it is written too. TeX has the commands of AMS, `\ce` for
chemistry, `\cancel` and `\boldsymbol`. There is no `\newcommand`, `\href` or `\color`.

Pictures and prints from the File menu show the formulas too, as shapes that need no font. Only letters that MathJax
has no shapes for, such as Japanese ones, are in a font of the reader's.

## Shapes that move by themselves

“Motion” in the format panel lets the chosen shape come up in several ways (fade in, rise, slide, drop or grow into place), fade out,
turn around, grow and shrink, go to and fro, shake or blink. With “Draws its line”, its outline is drawn little by little. Below it you say how long that lasts, and whether it happens once, again and again, or there and back. While you
edit, everything stays where it is drawn.

“Edit the times…” opens the timeline below the drawing. It has a row for each shape that moves, and those of the chosen
shape show its keys: what its place, size, turn or opacity is, and how much of its line is drawn, at which time. In between, the shape goes from one to the next.

- Move the slider to see the drawing at a time, or press “Play the motions”.
- Type a value in “Motion” while a time is shown, and it becomes a key at that time.
- With “Record what I move”, what you drag, resize or turn on the drawing becomes a key as well. Without it, you change the
  shape itself, and its motion goes along.
- Drag a key to another time, or press the left and right arrow keys on it. Delete takes it away. “Speed” says how the
  shape goes on to the chosen key.

In “Try the screens” and when you [present the pages](slides.md#presenting-the-pages), the motions begin when their screen or page
comes. For a person whose system asks for less motion, everything stands where its motion ends. A
[GIF, a video or an SVG](export.md) shows the motions too, the first two up to 20 seconds of them. Other pictures and paper show the shapes
where they are drawn. “Copy CSS” writes the motion as `animation` with its `@keyframes`. The ends of a line that are on a shape go
along with it.

A line has a “Motion” as well: it fades in or out, blinks, or draws itself from its start to its end, with its arrow at the tip. “Copy CSS” and
the kind “HTML/CSS/JS” have no word for a line that draws itself, and leave that out.
