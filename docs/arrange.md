# Lining up and grouping

Line things up, group them, put them in layers and containers, and let the editor arrange them.

## Lining up, groups and layers

With two or more things chosen, the buttons at the top of the format panel line up their edges or middles, make the
gaps between them equal (from three on), or give them one size. They go by the outermost edges of what is chosen,
and the size is that of the largest. With one shape chosen that lies in a frame or on a slide, it lines up with that.

Where the chosen shapes stand after each other, “Gap across” or “Gap down” says how far they are apart, and is empty while the
gaps differ. Type a number there, and the first shape stays where it is and the others follow.

With exactly two shapes chosen, “Swap places” puts each where the other one is. Both keep their size, and the lines stay with them.

The menu “Order and groups” makes a group and takes it apart. A press chooses the whole group, and a second press
the shape in it. The menu also locks what is chosen: it stays visible, and cannot be chosen or moved until “Unlock
everything”.

A page can have several layers. The menu ⋯ beside “Layers” in the panel on the left adds one. Where there is more than one, they
are in the list there, with what lies on each. New things go to the marked one. A layer can be hidden, locked and named like
everything else in the list, and the menu moves the marked one and deletes it with all that is on it. With something chosen,
the format panel moves it to another layer.

### Several things at once

With one thing chosen, the menu “Order and groups” selects all on the page that are like it: with the same look, fill, line or
letters, or of the same form. What is locked or hidden is left out. The menu of the right button has the first of these, too.

With several things chosen, the format panel has the part “Text and names of all”. What you type under “Text” is written on all
of them. Under “Names” you type what they are called in the list, and “Give names” names them in their order on the page: `#`
stands for a number from 1 on, `##` for the same as `01`, and `*` for the name that a thing has now.

“Number label” in the same part puts a small label on each of them, which counts them from 1 on, from the back to the front. With
one thing chosen it is in the part “Link and data”, with a field for a number of your own, such as `3b`. The counting leaves such a thing out.

“Select the same part everywhere” in the menu of the right button (Ctrl+Alt+A) also chooses the same part of the other variants
of a component, or of the other frames beside this one, such as the title of every card. What you change then changes in all of
them. It goes by the name of the part, or by its place among those of its form.

### Scale with lines and text

Handles change the size of a shape, and leave its lines and letters as they are. To make a finished drawing larger or smaller as a
whole, choose “Scale with lines and text” in the menu “Order and groups”. The handles then take along lines, letters, corners,
shadows, room and all that lies in the shape. In the format panel you give the size in percent instead. “Done” or Escape
is the end of it. Small signs of a set size, such as the plus of a folded container, stay as they are.

### Rulers and guide lines

Shift+R shows a ruler at the upper and the left edge of the drawing, and so do the menu of the right button on an empty place
and “Show rulers” in the format panel. Shift+R hides them again. The part of a ruler that what is chosen takes up is colored.

- Drag out of a ruler to put a guide line on the page. It stops at the edges and the middles of shapes, unless you hold Ctrl
  or ⌘, and its place stands beside the pointer.
- Drag a line to move it, and back into its ruler to be rid of it.
- With nothing chosen, the format panel has a list of the lines. There you add one, type its exact place, or remove it.

What you move or pull stops at the lines. They belong to the page and are saved with it, in a `.drawio` file in a word of our
own. While the rulers are hidden, the lines are hidden too and nothing stops at them. Pictures, prints and a drawing that is
only looked at have none of this.

### Tags

A tag is a name that things share, wherever they lie: `draft`, or `phase-2`. Choose some things and add it under “Tags” in the
format panel. With nothing chosen, the panel lists the tags of the page. A press on one chooses all that have it, and the
eye beside it hides them and brings them back. What is hidden is not in pictures and prints either, and the lines to it go along.
A style rule can be only for things with a tag. `.drawio` files keep them as `tags`.

## Arranging by the lines

With two or more shapes chosen, the buttons under “Arrange by the lines” find new places for them all at once:

- “Flow down” and “Flow to the right” put each shape after those whose lines lead to it, in rows or in columns.
  Where the lines go in a circle, some of them lead back.
- “Tree down” and “Tree to the right” put what comes from a shape beside each other, and the shape in the middle of
  them. The lines go from the middle of one side to the middle of the other.
- “Organization chart” is such a tree where the last ones hang one under the other, so that it does not get so wide.
- “Mind map” puts the first shape in the middle, and what comes from it on its left and right.
- “Rings around the first one” puts the shape where the lines begin in the middle, and the others on rings around it.
- “One circle” puts all of them on a circle.
- “Groups by their lines” brings together what many lines join, which shows the groups in a large drawing.
- “Tidy up where they stand” keeps the drawing as it is, and puts what stands roughly in a row or a column exactly in one.
  What is too close goes apart.
- “Move apart what overlaps” only moves shapes that lie on each other or have less than 10 pixels
  between them, by as little as it can.
- “Only find new ways for the lines” leaves the shapes where they are.

“Space between” says how far apart they stand, and “The other way round” lets what goes down go up, and what goes to the
right go to the left. Both are for the next press of a button. What only moves apart has a quarter of the space between.

While you point at one of the buttons, dashed lines show where everything would go.

With nothing chosen, all of the marked layer is arranged. With one container chosen, it is what lies in the container,
which keeps its size, as long as lines join it there and it has no auto layout. What is locked stays, and so do lifelines. What lies in a container goes along with it, and
a line to such a shape counts as a line to the container.

The lines between the shapes find new ways, without the corners that were put in by hand. Moving apart leaves those
as they are. One press of “Undo” brings everything back.

A container can do this by itself. Choose it, and pick a way under “Arrange what is in it” in the part “Container” of the format
panel. From then on, whatever you put into it, take out of it or join in it finds its place, and the container is as large as that
asks for. “By hand” ends it. `.drawio` files keep it, with the words that diagrams.net has for its own layout containers.

## Containers

A container holds shapes under a title: a lane of a flow, for example, or the parts of a system. The list of shapes
has one with its title on top and one with its title on the left side. Any other shape becomes a container with “Holds
shapes” in the format panel.
The “Position and size” of what lies in a container are told from the corner of that.

Drag a shape over a container, and an outline shows that it would go in; let go beside it, and the shape comes out.
What lies in a container moves with it, is copied with it, and is deleted with it. Take hold of the container by its
title: a press below that is for what lies in it.

The sign at the title folds a container to its title and opens it again. A line to something in a folded container ends
at the container for that time.

Without a mouse, choose a shape and pick its container under “Lies in” in the format panel. The panel also folds a
container, and has the side and the size of its title and the color below it. The size of a container follows
what lies in it only with [auto layout](design.md#auto-layout): without it, make it larger yourself when you need room.

### When a container gets another size

What lies in a container stays where it is, seen from the top left corner. Choose a shape in it and say under “With the
container” in the format panel to which sides it holds instead:

| Hold sideways, hold up and down | When the container gets larger, the shape         |
| ------------------------------- | ------------------------------------------------- |
| Left, top                       | Stays where it is                                 |
| Right, bottom                   | Goes along with that side                         |
| Left and right, top and bottom  | Grows, with the same room at both ends            |
| Center, middle                  | Goes along with the middle                        |
| In proportion                   | Gets another place and size as the container does |

So you see how a screen looks on a phone and on a tablet by pulling one side of it. In a frame with auto layout, the
frame finds the places, and there is nothing to choose here. A copy of a component that has another size than the
component holds things to its own sides.

### Cutting off what reaches beyond a frame

A frame that is a screen shows nothing beyond its edge. Choose it and switch on “Cut off what reaches beyond it” under
“Container” in the format panel: a row of cards then ends at the side of the phone, and a picture may be larger than the
place that it fills. The corners are cut off as round as those of the frame.

What is hidden stays in the drawing, and is chosen in [the list of what is on the page](basics.md#the-list-of-what-is-on-the-page).
Pictures, prints and “Try the screens” cut it off too, and the CSS says `overflow: hidden`. A `.drawio` file keeps this in
a word of its own, so diagrams.net shows all of it.

### Frames that scroll

Choose under “Scrolls when tried” whether the frame scrolls up and down, sideways or both ways. That cuts off what
reaches beyond it too. In “Try the screens”, a wheel, a finger or the arrow keys then bring the rest into sight, as far as
the content goes. A frame may lie in another one that scrolls, such as a row of cards on a long page.
What should stay where it is, such as a title or a bar with buttons, lies beside the frame. Or it lies in the frame, before
the rest of it: choose it, and switch on “Stays when the frame scrolls”. A round button over a long list is made that way.

While you edit, nothing scrolls: make the frame larger for a while, or choose what is hidden in the list. A frame that is
turned does not scroll.

### Columns, rows and squares

Choose a container or a frame and switch on “Show columns” under “Layout guides” in the format panel. It then has columns
over it, and what you move in it, or pull larger, stops at their edges. You choose how many there are, how far apart, and
the margin at the left and the right. The columns are as wide as the frame has room for.
Rows are made in the same way, one below the other.

“Show squares” puts a net of squares over the frame, 8 wide at first. What you move or pull in the frame then keeps to the
squares in place of the grid of the page, and to the corner of the frame wherever that is.

They are only there while you edit: pictures, prints and a drawing that is only looked at do not have them. A `.drawio` file
keeps them in a word of its own. In a frame that is turned, the columns are seen, and nothing lines up with them.
