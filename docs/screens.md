# Screens and prototypes

Draw the screens of an app, join them, and try them as if the app were there.

To begin a prototype, put “Prototype of an app” from the [templates](shapes.md#templates) on a page and press “Try”: it is a small shop to
go through. For screens of your own, take “Phone screen” from the list of shapes twice, put a button on the first one, and
choose the second one from “A press leads to” in the format panel. That draws the line, which can be drawn by hand as well.

## From names to a flow

A flow can begin with only the names of the screens:

1. Take “Screen” from the list of shapes and type its name. Enter ends the name.
2. Press Tab. The next screen stands to the right and is joined already, so type its name. Alt+Shift+Enter puts another one beside it from
   the same screen, for a second way.
3. Choose a line and write “What is done” and “Only when” in the format panel, such as “Press Sign in” and “wrong password”. Both are the
   text of the line, `Press Sign in [wrong password]`, and can be typed there as well.

“Try the screens” goes through the same drawing: a line leads on by itself, and nothing is joined twice. Where several lines begin at one
place, a press asks which way to go. Put shapes, pictures or a real screen on a screen whenever you like. Its name then goes above it.

With nothing chosen, “Check the ways through” in the format panel lists the screens that no line leads to, and the ones that nothing leads on
from. The [template](shapes.md#templates) “Screen flow” has the way from signing in to an order.

## Drawing a screen

Press F, or the button for a frame below the drawing, and choose a size such as “iPhone 16e / 14” in the format panel, or drag
from corner to corner. What the frame was drawn around lies in it from then on. In a screen the editor works as a design tool does:

- What you draw with R, O and F has no line there, and a text begins where you press.
- The letters take a tool while something is chosen too. To write on a shape, press Enter or press it twice.
- A drag that begins on an empty place of the screen chooses what it goes around. To move the screen, drag its name, or choose it first.
- Shift+A puts the chosen things in a frame that is not seen itself. A single frame with things in it gets auto layout itself, and
  nothing in it moves.

These go by “Cut off what reaches beyond it”: a container without that works as in a flow chart.

“Try the screens” in the bar fills the window and shows them one at a time, from the chosen one or the first, and goes on as the lines say.
To make a button on a screen lead on, put a rectangle over it and draw the line from there; without a text it is not
seen while you try the screens. Press beside the buttons, and for a moment you see where they are. The other moves are buttons below the screen. A page of your own has the button too, as
soon as there is a screen from the list of shapes, or a line that leads from one frame to another.

With nothing chosen, it begins with the first screen that no line leads to. For another one, choose that and switch on “One to
begin with” under “While you try the screens”. With several of them, the window has a list to begin with each. “Seen on”
shows the screens in the outline of a phone, a tablet or a computer.

Choose a line, and “While you try the screens” in the format panel says how the next screen comes:

| Choice                                 | What you see                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Is there at once                       | The next screen, without a motion                                               |
| Fades in                               | One goes as the other comes                                                     |
| What is on both moves to its new place | A card grows into a page, a mark slides to the next tab. The rest fades         |
| Pushes the last one away               | Both move, from the side that you choose                                        |
| Slides over the last one               | Only the next one moves                                                         |
| Lies on the last one                   | The last one stays behind it, darker: for a dialog, a menu or a sheet at a side |
| Takes the place of what lies on top    | One dialog goes and the next one stands there, on the same screen               |

With “What is on both moves to its new place”, two things are the same when they have the same name, the same text, or come from
the same [component](design.md#components); of several, the first goes with the first. So copy a screen, move, enlarge or color what is on
the copy, and draw a line to it. Places, sizes, turns, colors and the size of a text go bit by bit, and other forms and texts fade
into each other. Real screens fade as a whole.

A line between two things on the same screen is no move, unless you choose “Scrolls to it”: then the frame around its end
scrolls until that is in sight.

A line that you draw from a screen to a dialog, or to another frame that is much lower than the screen, lies on the last one from
the start.

What lies on a screen goes away with a press beside it, with “Back”, or with a line that leads to the screen behind it.
With “Stays when you press beside it”, a press there does nothing. It stands in the middle, at a side, in a corner, or right
under what was pressed, as a menu does. The color on the screen behind it can be another one, or none.

You choose how long the motion takes and how its speed goes, and “Back” shows it the other way around. Beside the speeds and
springs that are ready, “Your own curve” takes the two points of a `cubic-bezier()` of CSS, and “Your own spring” how much it
bounces. A small picture shows the way over the time. The keys of a motion have the same choice. For readers who asked their system for
less motion, the screens change at once.

Not everything has to begin with a press. “Begins” in the same part of the panel has these too:

| Choice                                                        | What happens                                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| As long as the pointer is over it, as long as it is held down | The next screen goes when the pointer does: for a menu or a hint                                                                  |
| When the pointer comes over it, when the pointer leaves it    | The next screen stays                                                                                                             |
| When it is pressed down, when it is let go                    | One half of a press                                                                                                               |
| When it is dragged                                            | It is pulled a little way, in any direction                                                                                       |
| With a key                                                    | Press the key in the field, also with Ctrl, Alt or Shift, or a button of a game controller. It works while no field has the focus |
| After a while                                                 | The screen goes on by itself                                                                                                      |
| When the video comes to a time, when the video ends           | For a video, and for a line that begins at one                                                                                    |

What begins with a key or after a while is a button below the screen too. A finger is over nothing before it presses, so a
tap does what the pointer would. With the Tab key and Enter, every place on a screen can be pressed.

A shape on a screen, or the screen itself, can go back without a line: choose it, press the plus sign beside “While you try the
screens”, and it “Goes back to the last screen”. With “After a while”, a word of thanks goes by itself. “Controls a video” plays or pauses a video on the screen, turns its sound on or off, goes to a time in it, or skips on or back. A press on a shape with a link opens that link in a new tab,
unless a line begins there with a press.

## Screens that remember

A cart that counts, a box that is ticked, a button that leads elsewhere once you agreed: the [styles](design.md#styles) are the memory of
the screens while you try them. The same plus sign gives a shape, or a screen, something to do with them:

| Choice                      | What it is for                                                           |
| --------------------------- | ------------------------------------------------------------------------ |
| Gives a style a value       | Other words, another color or number, or something that is shown at last |
| Adds to a number (a length) | One more in the cart, or one less. It stops at 0                         |
| Shows or hides, in turn     | A check mark, a menu, a part that folds out                              |
| Changes the mode            | The whole app in the evening, or in another language                     |

A shape can do several things, one after the other, and then go on where its line leads. To show a number, choose the length under
“Words” in the “Styles” of a shape: its text is the number then.

“Only if” compares a style with a value, on a line as well as for what a shape does. Draw two lines from one button, one of them
“Only if” the cart is 0: it goes there as long as the cart is empty, and where the other one leads after that. Of several lines, the first one whose
condition holds is taken, before those without a condition. A place where nothing would happen is no button.
In a drawing without styles the panel says how to add a value, in the place of “Only if”.

“Works out a value” gives a style the worth of a sum that you write with the names of the styles: `(price + 5) * count`, or `"Hello, " + name` for a text.
“A condition you write”, at the end of the list of “Only if”, takes a whole condition: `count > 3 and not agreed`. The signs are `+ - * / ( )`, `= != < <= > >=`, and
`and`, `or`, `not`. A name with a space or a sign in it can stand in braces: `{count of all}`. Below the field you see what it is worth now.

“Start again” gives all styles their first values again. The drawing itself does not change while you try it.

## Screen flows

A `*.flow.json` file lists the screens of an app and the moves between them, in the form of
[Story Flow](https://github.com/zigbang/storybook-addon-story-flow). “Open” shows it as a drawing: a
shape for each screen, a diamond for each branch and a line for each move. It is saved as `*.flow.json` again, and
other programs still find the screens, the branches and the moves in it. What the form has no place for, such as where
a screen lies, its colors or notes beside it, is kept under `x-meguri`, which the others skip. A file that was opened
and not changed is saved as it was.

A rectangle that is added becomes a screen, a diamond a branch, and a line between two of them a move.

Where the file has `scenarios`, a list in that window keeps to one of them: only its screens and moves are there. In the
drawing, the data `scenarios` of a shape or a line has their ids, with commas between them. A line without it goes with
the screens at its ends.

While there is no screen for a shape, its data `noStoryReason` can say why, such as “Planned for May”. The shape shows
that text.
