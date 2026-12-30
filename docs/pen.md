# Forms of your own

Draw with the pen or by hand, and make new forms of the shapes that are there.

## Drawing with the pen

“Pen” below the drawing draws a form of your own. Press to put a point, or press and drag to bend the way through it. A
press on the first point closes the form. A press on the last one, Enter or Esc ends it open. Shift keeps the next
point in one of eight directions, Ctrl or ⌘ puts it past the grid, and Ctrl+Z takes back the last one.

“Freehand” draws the way the mouse, the finger or the stylus goes, and stays for the next stroke until Esc. The line becomes a
form with few points, so it can be changed like one of the pen. When it ends near where it began, it closes, and is not
filled: a ring around something does not cover it.

While it is on and nothing is chosen, the format panel says how the hand draws. “Brush” paints a stroke with a width of its own, and a
pen that is pressed harder paints wider, by as much as “Effect of the pressure” says; the mouse and fingers always paint the same. With “Only the pen
draws”, a finger moves the drawing and two zoom it, so the hand can lie on the glass. The browser keeps all of this for the next time.

The button beside “Freehand” has the eraser, the bucket and the lasso:

- The **eraser** (Shift+E) takes away what it goes over. A line gets a gap, and a filled form gets a bite. With nothing chosen it rubs only
  on forms drawn with the pen or by hand; choose another shape to rub on that one. The format panel says how wide it is, and it stays until Esc.
- The **bucket** (Shift+B) fills the place you press, up to the lines around it. The lines may belong to several shapes, and may be open as long
  as they cross. A whole shape gets the color itself, and any other place gets a shape of its own. Choose the color in the format panel.
- The **lasso** (Q) chooses what you draw around: the shapes and lines whose middle lies inside. While the points of a form are shown,
  it chooses the points. With Shift it adds to what is chosen, and with Shift and Alt it takes away.

Double-click the form to change it, or press “Edit points” in the format panel:

- Drag a point, or one of the two handles of a round one. With Alt the other handle stays where it is.
- Drag the dot in the middle of a piece to add a point there.
- Press a point with Alt, or double-click it, to turn a corner into a round point and back.
- Press more points with Shift, pull a frame around them, or press Ctrl+A or ⌘A for all. A drag of one of them, the arrow
  keys and Delete are for all that are chosen.
- P takes the pen, and what it draws now belongs to the form. Begin at one of its points to let a line branch off there, and end at another
  to join them. Points at the same spot move together. A filled form is open then, and fills each of its lines from the end to the beginning.
- Delete takes the chosen point away. Esc or a press elsewhere ends it.
- “Cut here” in the panel opens a closed form at the chosen point, and makes two shapes of an open one. Choose several
  open ones and press “Join the ends” to make one of them, joined where they are the closest.

“Edit points” also turns a rectangle, an ellipse or another shape that is only an outline into such a form. That is the
way to begin without a mouse: Tab goes through the points, and the arrow keys move one. The panel has its place in
numbers too.

The panel makes more of a form, and of a rectangle, an ellipse or another outline too:

- **Fewer points** leaves out those without which the form looks nearly the same. It is for forms that go by points.
- **Make the line a shape** gives a filled form as wide as the line, with its ends, its corners and each of its dashes.
  A shape that is filled or has a text keeps that, and the new form lies in front of it.
- **Grow** and **Shrink** move the edge of a closed form out or in by as much as the number says. The corners become as those
  of its line: round, sharp or cut off.

A drawn form can have a color, a text and lines like any other shape. In a `.drawio` file it is a shape that
diagrams.net shows and changes in its own way. When its outline is changed there, the points are gone here, and the
new outline is shown.

## Making one shape of several

Choose two or more shapes that have an outline, and use “Make one shape” in the format panel:

- **Unite** puts them together.
- **Cut the front ones out of the back one** makes holes and bays.
- **Keep only what overlaps** leaves what lies in all of them.
- **Cut out what overlaps** leaves the rest.

The shape furthest back keeps its look, its text and its lines, and gets the lines of the others. The others are gone,
with their texts. Curves stay curves, and the points of the new shape can be moved as those of one
that was drawn with the pen, also around its holes. Pictures, texts, containers, tables and open forms cannot be used.

The new shape remembers the outlines that it was made of, so all of this can change later in the format panel, under “Made of
several shapes”:

- Press another of the four buttons to make it in that way.
- Double-click it, or press Enter or “Move the shapes in it”, to see the outlines. Drag one, or go to it with Tab and use the
  arrow keys. Delete takes it out, and Esc or a press elsewhere ends it.
- **Take apart** makes a shape of each again. They all look as the one shape did.

Once you move a point of the outline, it is one form as any other, and does not remember them.

**Cut into pieces** cuts the chosen shapes where their edges cross, and leaves each piece as a shape that looks as the one in
front there did. To build a form of areas, cut the shapes, delete the pieces that you do not need, and unite the others.

**Build by drawing over** makes shapes of the same pieces with the pointer. Draw over some of them, and they become one shape, with the look of the
shape in front where the stroke began. Press one alone to make it a shape of its own. With Alt the pieces are taken away. Press beside the shapes to end.

In a `.drawio` file the outline is part of the shape, so that other programs can draw it.

### Masks

To see a picture or some shapes only within the form of another one, put that form behind them, choose all of them, and use “Mask with the
back one” in the menu “Order and groups” or of the right button. They become a group, where the shape furthest back is not seen itself any more, but
cuts the others. Double-click in the group to move what is cut. “Remove the mask” shows all of it again.

A mask cuts by its outline, and its color and its opacity do not count. In diagrams.net nothing is cut, and the shape is seen behind the others.

### Drawing a shape again and again

“Repeat” in the format panel draws a shape many times, with all that lies in it: in rows, or around a ring. Only the first one is there, so
changing it changes them all, and pressing any of them chooses it.

- In rows, you set how many stand beside and below each other, and the room between them. With less than 0 they lie on each other. Each can
  be turned against the one before, and be larger or smaller than it.
- In a ring, you set how many there are and the radius. “Keep them upright” lets them go around without turning.
- “Make a shape of each” ends the repeat and gives you shapes that you can change one by one.

There are at most 100 in a row or a ring, and 1000 in all. When a group repeats, a shape of it lies in front of all repeats of the shapes
behind it. A `.drawio` file keeps the repeat, but diagrams.net shows only the first one.

### Turning a shape in space

“3D” in the format panel turns a shape with all that lies in it, as a card that is held aslant. It stays flat itself.

- “Tip back” turns it around the line across its middle, and “Turn sideways” around the one down its middle.
- “Nearer” brings it closer, or farther away with less than 0. It is only seen with perspective.
- “Seen from” is how far away the eye is: the nearer, the more its sides run together. With 0 there is no perspective.

Once it is turned, a small ball appears beside the shape. Dragging it rolls the shape under the pointer, and with Shift in steps of 15°.

Under “Motion” the same three can change over time, and “Turns to the front” is there for a card that turns up. “Copy CSS” writes `perspective`, `rotateX`
and `rotateY`. The ends of lines stay where the shape lies flat, and what is in front goes by the order of the
shapes, not by how near they are. A `.drawio` file keeps it, but diagrams.net shows the shape flat.
