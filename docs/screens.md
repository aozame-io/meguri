# Screens and prototypes

Draw the screens of an app, join them, and try them as if the app were there.

## Trying it at once

Put “Prototype of an app” from the [templates](shapes.md#templates) on a page and press “Try”: it is a small shop to go through. For screens of your own:

1. Take “Phone screen” from the list of shapes twice.
2. Put a button on the first one, and choose the button.
3. Choose the second screen from “A press leads to” in the format panel. That draws the line. You can draw it by hand as well.
4. Press “Try the screens” in the bar.

## From names to a flow

You can begin with only the names of the screens:

1. Take “Screen” from the list of shapes and type its name. Enter ends the name.
2. Press Tab. The next screen stands to the right and is joined already, so type its name.
3. Press Alt+Shift+Enter for another screen from the same one, as a second way.
4. Choose a line and write “What is done” and “Only when” in the format panel, such as “Press Sign in” and “wrong password”. You can also type `Press Sign in [wrong password]` on the line.

“Try the screens” works with this drawing as it is. Put shapes and pictures on the screens whenever you like. The [template](shapes.md#templates) “Screen flow” has the way from signing in to an order.

With nothing chosen, “Check the ways through” in the format panel lists the screens that no line leads to, and the ones that nothing leads on from.

## Drawing a screen

Press F, or the button for a frame below the drawing. Choose a size such as “iPhone 16e / 14” in the format panel, or drag from corner to corner. What the frame was drawn around lies in it from then on.

In a screen the editor works as a design tool does:

- **Draw**: what you draw with R, O and F has no border there, and a text begins where you press.
- **Change the tool**: the letters work while something is chosen too. To write on a shape, press Enter or press it twice.
- **Choose several**: drag from an empty place of the screen.
- **Move the screen**: drag its name, or choose it first.
- **Put things together**: Shift+A puts the chosen things in a frame that is not seen itself.

## Trying the screens

“Try the screens” shows them one at a time in the whole window, and goes on as the lines say. Press beside the buttons, and for a moment you see where they are.

- **A button in a picture**: put a rectangle over it and draw the line from there. Without a text, it is not seen while you try the screens.
- **Where it begins**: choose a screen, and switch on “One to begin with” under “While you try the screens”.
- **In the outline of a phone**: choose a phone, a tablet or a computer under “Seen on”.

### How the next screen comes

Choose a line, and choose under “While you try the screens” in the format panel. You also say there how long it takes, and how its speed goes.

| Choice                                 | What you see                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| Is there at once                       | The next screen, without a motion                                               |
| Fades in                               | One goes as the other comes                                                     |
| What is on both moves to its new place | A card grows into a page, a mark slides to the next tab. The rest fades         |
| Pushes the last one away               | Both move, from the side that you choose                                        |
| Slides over the last one               | Only the next one moves                                                         |
| Lies on the last one                   | The last one stays behind it, darker: for a dialog, a menu or a sheet at a side |
| Takes the place of what lies on top    | One dialog goes and the next one stands there, on the same screen               |

For “What is on both moves to its new place”, copy a screen, move, enlarge or color what is on the copy, and draw a line to it.

What lies on a screen, such as a dialog or a menu, goes away with a press beside it, or with “Back”. It can stand in the middle, at a side, in a corner, or right under what was pressed. You can also choose “Stays when you press beside it”, and the color on the screen behind it.

### Without a press

Choose a line, and choose under “Begins” in the same part of the panel:

| Choice                                                        | What happens                                                                                                                      |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| As long as the pointer is over it, as long as it is held down | The next screen goes when the pointer does: for a menu or a hint                                                                  |
| When the pointer comes over it, when the pointer leaves it    | The next screen stays                                                                                                             |
| When it is pressed down, when it is let go                    | One half of a press                                                                                                               |
| When it is dragged                                            | It is pulled a little way, in any direction                                                                                       |
| With a key                                                    | Press the key in the field, also with Ctrl, Alt or Shift, or a button of a game controller. It works while no field has the focus |
| After a while                                                 | The screen goes on by itself                                                                                                      |
| When the video comes to a time, when the video ends           | For a video, and for a line that begins at one                                                                                    |

### Without a line

Choose a shape or a screen, and press the plus sign beside “While you try the screens”:

- **Goes back to the last screen**: with “After a while”, a word of thanks goes by itself.
- **Controls a video**: plays or pauses it, turns its sound on or off, goes to a time in it, or skips on or back.

A press on a shape with a link opens the link in a new tab.

## Screens that remember

You can make a cart that counts, a box that is ticked, or a button that leads elsewhere once you agreed. While you try the screens, the values of [styles](design.md#styles) change and are remembered. The same plus sign gives a shape or a screen something to do:

| Choice                      | What it is for                                                           |
| --------------------------- | ------------------------------------------------------------------------ |
| Gives a style a value       | Other words, another color or number, or something that is shown at last |
| Adds to a number (a length) | One more in the cart, or one less. It stops at 0                         |
| Shows or hides, in turn     | A check mark, a menu, a part that folds out                              |
| Changes the mode            | The whole app in the evening, or in another language                     |

A shape can do several things, one after the other, and then go on where its line leads. To show a number, choose the length under “Words” in the “Styles” of a shape.

“Start again” gives all styles their first values again. The drawing itself does not change while you try it.

### Another way by a condition

“Only if” compares a style with a value. Draw two lines from one button, for example, one of them “Only if” the cart is 0. It goes there as long as the cart is empty, and where the other one leads after that. What a shape does can have a condition too.

### Writing a sum

“Works out a value” gives a style the worth of a sum that you write with the names of the styles, such as `(price + 5) * count`, or `"Hello, " + name` for a text. “A condition you write”, at the end of the list of “Only if”, takes a whole condition, such as `count > 3 and not agreed`. Below the field you see what it is worth now.

The signs are `+ - * / ( )`, `= != < <= > >=`, and `and`, `or`, `not`. A name with a space or a sign in it stands in braces: `{count of all}`.

## Screen flows

A `*.flow.json` file lists the screens of an app and the moves between them, in the form of [Story Flow](https://github.com/zigbang/storybook-addon-story-flow). “Open” shows a shape for each screen, a diamond for each branch and a line for each move. Add a rectangle, a diamond or a line, and there is another screen, branch or move. It is saved as `*.flow.json` again, so other programs can read it.

- **Keep to a scenario**: where the file has `scenarios`, a list in the window for trying it keeps to the screens and moves of one.
- **Why there is no screen yet**: write it in the data `noStoryReason` of a shape, such as “Planned for May”. The shape shows it.

## Fine points

### While you draw

- A container works as a screen when “Cut off what reaches beyond it” is on. Without that it works as in a flow chart.
- Shift+A on a single frame with things in it gives that frame auto layout, and nothing in it moves.
- When you put something on a screen that has only a name, the name goes above it.

### Ways through

- It begins with the screen that is chosen, or else with the first one that no line leads to. With several to begin with, the window has a list of them.
- “Try the screens” is there as soon as there is a screen from the list of shapes, or a line from one frame to another.
- Where several lines begin at one place, you are asked which way to go. With conditions, the first line whose condition holds is taken, and one without a condition when none does.
- What begins with a key or after a while, and all other moves, are buttons below the screen. With the Tab key and Enter, every place on a screen can be pressed.
- A finger is over nothing before it presses, so a tap does what the pointer would.
- A line between two things on the same screen is no move. Choose “Scrolls to it”, and it scrolls until the end of the line is in sight.
- When a line begins at a shape with a link, a press follows the line.
- A place where nothing would happen is no button.

### Motions

- With “What is on both moves to its new place”, two things are the same when they have the same name, the same text, or come from the same [component](design.md#components). Of several, the first goes with the first. Other forms and texts, and real screens, fade.
- A line from a screen to a dialog, or to another frame that is much lower than the screen, lies on the last one from the start. It also goes away with a line that leads to the screen behind it.
- “Back” shows a motion the other way around. For readers who asked their system for less motion, the screens change at once.
- “Your own curve” takes the two points of a `cubic-bezier()` of CSS, and “Your own spring” how much it bounces. The keys of a motion have the same choice.

### Values and `*.flow.json`

- In a drawing without styles, the panel says how to add a value, in the place of “Only if”.
- Where a screen lies, its colors and notes beside it are kept under `x-meguri`, which other programs skip. A file that you did not change is saved as it was.
- The data `scenarios` of a shape or a line has the ids of its scenarios, with commas between them. A line without it goes with the screens at its ends.
