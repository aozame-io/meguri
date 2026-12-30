# Lines

How lines join shapes, bend, cross and flow, and how to follow them in a large drawing.

## Bending a line

Drag a line where you want it to bend. You need not choose it first. Its text can be dragged the same way.

A chosen line has dots to take it by. On a line with right angles, a dot moves its piece across. On a straight line, it makes a corner there. Drag a corner back to the straight way, and it is gone.

“Way of the line” in the format panel has the place of each corner in numbers. It also has buttons that turn the line around and let it find its own way again.

### Texts at the ends

Double-click a line to write on it. It can have more texts, such as `1` and `0..*` at its ends. Choose the line and press “At the start”, “In the middle” or “At the end” under “Write on the line” in the format panel.

## Kinds of lines

“Line” in the format panel changes how a line looks and which way it goes.

- **Route**: around shapes, with right angles, straight, curved and more. There is one “Between tables”, and two isometric ones with slopes of 30 degrees.
- **Start** and **End**: the signs at the ends.
- **Line kind**: one line, two lines, a broad arrow, a pipe, lightning and more. Broad ones have a color inside and a width.
- **Squarely between the shapes**: a straight line runs exactly across or down between two shapes that lie across from each other.

“More about the line” has the rest:

- **Gap at start** and **Gap at end** keep the line away from the shape.
- **Corners go along with the shapes** moves the corners of a line when one of its shapes is moved.
- The sizes of the ends, the [flow](#lines-on-which-something-moves) and the [crossings](#where-lines-cross)

### Bundled lines

Many lines are easier to read when they run together. Choose two or more and press “Bundle the lines” in the format panel. They run side by side through a tie, and still join the same shapes.

Drag the tie, and the lines follow. Choose the tie to change the space between the lines, or to “Let the lines go”.

## Lines that go around shapes

New lines go around the shapes in between. When you move a shape, they look for another way. For a line that should not do so, choose right angles or a straight line under “Route”.

In a drawing that came from a `.drawio` file, new lines have right angles. draw.io does not know lines that go around shapes, and would draw them straight across what is in between.

Where lines lie on each other, “Only find new ways for the lines” puts them side by side, without moving the shapes. A drawing that is made from a text, or arranged by its lines, has them side by side from the start.

## Where lines cross

“Crossings” in the format panel makes it easier to tell crossing lines apart. A line can hop over another in a bow, a gap, a peak, or a gap between two strokes.

The line in front hops. To turn that around, use “Bring to front” on the other one. To change all lines of a page, choose them with “Select all lines” in the menu of a right click.

## Lines on which something moves

“Flow” in the format panel lets dashes, dots or rings move along a line, to show which way something goes. “Flows backward” turns it around.

“Stop the flow” above the drawing holds everything still. Among the files that you export, an SVG, a GIF, a video and HTML move too. In a PNG and on paper, everything stands still.

## Following the lines

In a large drawing, you can look at one shape and only what the lines join it with. Choose “Follow the lines” in “More tools” of the bar. What leads to the shape stands on the left, and what it leads to on the right.

- **Go on**: press another shape. “Back” goes back.
- **See further**: the plus sign shows what is one more line away.
- **See only what a change reaches**: the list beside it leaves only the lines that lead out. The lines that lead in show what the shape depends on.
- **See its place in the drawing**: “Show on the page” closes the window and brings the shape into sight.

The drawing itself is not changed.

## Fine points

- A line that goes around shapes keeps 10 pixels away from them and takes the way with the fewest corners. It comes closer where there is less room, and goes across the shapes where there is no way out.
- It does not avoid groups, lifelines, what its ends lie in, or what lies in its ends.
- A line “Between tables” and an isometric one go straight from point to point once you drag a dot of them.
- Corners put in by hand do not count while a line is bundled.
- A line does not hop right beside a corner or an end, and crosses lines that lie close together in one hop. Curved lines do not hop.
- For a person whose system asks for less motion, nothing flows in the first place.
- “Follow the lines” counts a table, a class and a group as one shape. With more than 13 shapes beside one, 12 are shown, with a sign for the others. Press the sign to see them all.
