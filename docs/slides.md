# Slides and presenting

Make a talk of a text or of single slides, show it, and take it to PowerPoint. A drawing that is no talk can be presented page by page too.

## Slides

“Make slides” in the File menu, or “Write a talk” on an empty drawing, opens a window for [the text of the talk](#a-talk-as-a-text).
“Begin with an empty slide” there makes the page a slide of 16 to 9. The panel on the left gets a list of all slides. An
empty drawing becomes the first slide. A drawing with something on it keeps its page, and the slides come after it.

- The plus button above the list asks for a layout: a title slide, a section, title and text, two columns, only a title,
  one sentence, or a blank slide. The new slide comes after the one that is shown, with its size and background.
- Drag a slide in the list to put it elsewhere. With the keyboard, the up and down arrows show the slide before or after,
  with Alt they move it, and Delete removes it.
- Press an empty place twice to write there. What an empty place says is only in the editor, not in pictures, on paper or
  while presenting.
- With nothing chosen, “Slide” in the panel on the right has the size (16 to 9 or 4 to 3, for all slides) and “Change the
  layout”. Another layout keeps the texts that are written, also those it has no place for.
- “Theme” has six sets of colors and fonts for all slides. The paper, the titles, the texts and the shapes that are added go
  by it, and what got another color or font by hand keeps it. The fonts are below the themes. The colors are
  [styles](design.md#styles) of the drawing: change one there, and all slides follow.
- Things can [come up one after the other](#things-that-come-up) while the slide is shown.
- What is dragged lines up with the edges and the middle of the slide too.

A picture, a printed page and a PDF have exactly the size of the slide, and slides stay white in the dark theme. In a
`.drawio` file a slide is a page with paper of its size, and other editors show it like that.

### A talk as a text

The window begins with a talk that asks others to decide something: what is wrong, what could be done, how that would look,
and what is to be decided. Write yours over it, in Markdown.

- Three dashes on a line of their own begin the next slide. In a text without them, each heading does.
- A slide is laid out by what is on it. A heading `#` with a line or two is a title slide, `###` headings stand beside each other
  as columns, and one sentence alone is written large. Letters are as large as there is room.
- Tables become tables, and blocks of `mermaid`, `plantuml` and `sql` become shapes, all of which can be edited.
- `![](#Page-1)` shows [a page of the drawing](#a-diagram-on-a-slide). `<!-- … -->` is a note for the speaker.
- `theme: night` and `size: 4:3` between two lines of dashes at the very top choose the theme and the size.

An AI makes slides of the same text in [a file](./ai.md#slides), and there they follow the text.

### A diagram on a slide

A slide can show a page of the same drawing: with nothing chosen, press the plus button at “Show a page of this
drawing” in the panel on the right, and choose the page. It is drawn anew when that page is changed, so the plan in the talk is the plan as it is now. With it chosen, “Open
the page” in the panel leads there.

- While you present, only the slides follow each other, and the pages with the diagrams are left out.
- “Print or save as PDF…” leaves these pages out as well (“All but diagrams” at “Pages”). To hand them out too, choose “All pages” there.
- If the page is deleted, the last picture of it stays on the slide.

Tables, charts and diagrams that you add to a slide with only a title or an empty text take the free place on it, with letters
that can be read from the last row.

### Things that come up

Choose something on a slide, and say under “Coming up” in the panel how it comes: it appears, fades in, or rises. While
the slide is shown, each press brings the next turn, and the next slide follows after the last one. A step back takes the
last turn away again.

- What you choose together comes together. The arrows let a turn come earlier or later, and “Together with others” puts
  the chosen things into the turn before.
- What lies in a container or a group comes with it, and a line with the last of the shapes that it is tied to.
- With nothing chosen, the panel lists the turns of the slide. Press one to choose what comes in it.
- While you edit, in pictures and on paper, everything is there. For readers who ask their system for less motion, things
  appear at once.

### Files for PowerPoint

With slides, the File menu also has “Download PowerPoint (.pptx)”. Shapes, texts, tables, charts, pictures, links and speaker notes
stay what they are there: you can change a text, move a shape, and a line follows the shapes that it is tied to. Titles and
texts sit in the layouts of the file, and its colors and fonts are those of the theme.

- Formulas, components of a catalog and frames that cut off what sticks out become pictures, since PowerPoint has nothing
  like them. A picture of a component
  shows its frame and its name.
- A chart opens its numbers in Excel with “Edit Data”. One that is turned or drawn as if by hand becomes a picture.
- A shape or a line that PowerPoint does not know becomes a free form in the same look. Its outline can be changed, but a
  line of that kind does not follow a shape.
- Things that [come up](#things-that-come-up) do so there too. A part of a group that would come by itself is there at once.
- What flows along a line stands still, and PowerPoint takes its own fonts for those that a computer does not have, so a line of text can
  break at another word.
- A page of the drawing that is no slide comes as a slide too, made smaller where it has to be. One that [a slide
  shows](#a-diagram-on-a-slide) is only there, as a picture.

## Presenting the pages

“Present the pages” in the File menu shows the page over all of the window, without the grid and the panels, and as large
as there is room. With slides, the button “Present” in the bar does the same. The button there fills the screen too, where the browser can do that.

- The right arrow, Page Down and Space go on to the next page, the left arrow, Page Up and Shift+Space back. Home and End
  go to the first and the last. Esc ends it.
- A shape with a link to a page leads there with a press. With the keyboard, Enter chooses the first
  shape and Tab the next, and Enter on the one with the link goes there.
- The wheel and two fingers still zoom, and a drag moves the drawing. The next page is shown whole again.

A page can also move by itself when it comes. With nothing chosen, add steps under “When the page opens” in the format panel:
hide everything, show one shape after the other, make one stand out or go to it, with the same steps as those of
a link. “Try it” below them presents the page, and Esc brings you back. They begin again at the end unless you take that away. Who asked the system for less motion sees them once, without the
fading. In a `.drawio` file they are the animation of the page, as diagrams.net has it, and so they are read from there.

A slide fills the screen, and what lies beside it is not seen. A click or a swipe goes on to the next one too, and so does
Enter on a slide without links. A slide cannot be moved, and the buttons go when the pointer rests.

“Speaker view” opens a window of its own with the page, the next one, your notes and the time. Leave it on your screen, put the
slides on the one that the others see, and turn the pages in either. Write the notes under “Speaker notes” in the panel on
the right, while nothing on the slide is chosen.

It shows the drawing as it was when it began.
