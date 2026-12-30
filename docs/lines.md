# Lines

How lines join shapes, bend, cross and flow, and how to follow them in a large drawing.

## Bending a line

A chosen line can be taken by the dots on it. Drag the dot on a piece of a line with right angles to move that piece
across, and the dot in the middle of a straight piece to make a corner there. A corner that you drag back to the
straight way is gone. The dot below its text moves the text along the line, or beside it.

A line between two shapes need not be chosen first: drag it where you want it to bend. Its text can be dragged the same way.

A line can have more texts than its own, such as `1` and `0..*` at its ends. Choose the line and press “At the start”, “In the
middle” or “At the end” under “Write on the line” in the format panel, or double-click the line away from its text. Such a
text goes along with the line; it can be dragged, and has a look of its own.

The format panel does the same without a mouse. “Way of the line” has the place of each corner in numbers, and
buttons that add a corner, turn the line around, and let it find its own way again.

## Kinds of lines

Under “Line” in the format panel a line gets its way, its signs and what it is made of:

- **Route** has, besides those above, right angles that go across or down first, lines “Between tables” that go straight out
  to the sides before they turn, and two isometric ways, with slopes of 30 degrees. Taken by a dot, such a line goes
  straight from point to point
- **Squarely between the shapes** lets a straight line run exactly across or down, where the two shapes lie across from each
  other
- **Line kind** is one line, two lines, a broad arrow, a tapered arrow, a pipe, a wire with stripes, a line with another color inside,
  lightning, or a line with a jolt in its middle. From the broad arrow to the lightning they have a color of their own, and those with a breadth a field for it
- **Start** and **End** are the signs, with a size for each. Most of them are there filled and hollow
- **Gap at start** and **Gap at end** keep the line away from the shape. They are under “More about the line”, as the
  sizes of the ends, the flow and the crossings are
- **Corners go along with the shapes**, also there, moves the corners of a line when one of its shapes is moved. Without it they
  stay where they were put, unless both shapes move

### Bundled lines

With two or more lines chosen, “Bundle the lines” in the format panel puts a tie where they run closest together. From then on they
run side by side through it, each in its own lane, and still join the same shapes. Drag the tie, and the lines follow. Choose the
lines again to add a second tie. The panel of a tie has the space between the lines, a button that chooses them, and “Let the
lines go”. Corners put in by hand do not count while a line is bundled.

## Lines that go around shapes

“Route” in the format panel says how a line goes: around shapes, with right angles, straight or curved, or in one of the
[other ways](#kinds-of-lines). A line around
shapes keeps 10 pixels away from the shapes that are not its own ends, or less where there is less room. It takes the way with the fewest corners, and looks
for another one as soon as a shape is moved into it. Where the shapes leave no way out, it goes across them.

New lines go around shapes. In a drawing that came from a `.drawio` file they have right angles, since diagrams.net
does not know this kind of line: there, a line around shapes is drawn with right angles, straight across what is in
between. The file keeps the choice, and here the line goes around again.

When a drawing is made from a text, or its shapes are arranged by their lines, lines that would lie on each other are put
beside each other. “Only find new ways for the lines” does so where the shapes stand as they should.

A line goes across groups and lifelines, and does not avoid what its ends lie in, or what lies in its ends.

## Where lines cross

“Crossings” in the format panel says what a line does where it crosses another: it goes straight over, or hops over it in a
bow, a gap, a peak, or a gap between two strokes. “Width of crossings” makes the place wider. Of two lines, the one in front
hops, so “Bring to front” turns that around. To let all lines of a page hop, choose them with “Select all lines” in the menu of a
right click.

A line does not hop right beside a corner or an end, and crosses lines that lie close together in one hop. Curved lines
do not hop, but others hop over them.

## Lines on which something moves

“Flow” in the format panel lets dashes, dots or rings move along a line, to show which way something goes. “Flows backward”
turns the way around. The files say it as diagrams.net does, and what they say of the time, the number and the size of the
dots is kept to.

The button “Stop the flow” above the drawing holds everything still. For a person whose system asks for less motion,
nothing moves in the first place. An SVG file moves too, and follows the same setting. In a PNG file and on paper, the dots
stand still on the line.

## Following the lines

In a large drawing, “Follow the lines” in “More tools” of the bar opens a window with one shape and only what the lines join it with. It
begins with the chosen shape, or else with the one that has the most lines. What leads to it stands on the left, and what
it leads to on the right, as the arrows of the lines say.

- Press another shape to go on from there, and “Back” to go back. With the keyboard, Tab chooses a shape and Enter goes
  on to it.
- The plus sign shows what is one more line away. The list beside it leaves only the lines that lead out, or in: all
  that is reached by a change, or all that a shape depends on.
- With more than 13 shapes beside one, 12 are shown, with a sign for the others. Press the sign to see them all.
- “Show on the page” closes the window and brings the shape into sight in the drawing.

A table, a class and a group count as one shape. A container is shown folded when lines lead to shapes in it. The drawing
itself is not changed.
