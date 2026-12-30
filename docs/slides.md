# Slides and presenting

Make a talk of a text or of single slides, show it, and take it to PowerPoint. A drawing that is no talk can be presented page by page too.

## Slides

Press “Make slides” in the File menu or on an empty drawing. There are two ways to begin:

- **From a text**: write your talk over [the one in the window](#a-talk-as-a-text).
- **Slide by slide**: press “Begin with an empty slide”.

The panel on the left gets a list of all slides. A drawing that was there already keeps its page.

### Adding, ordering and writing

- **Add one**: the plus button above the list asks for a layout: a title slide, a section, title and text, two columns, only a title, one sentence, or a blank slide.
- **Change the order**: drag a slide in the list.
- **Write**: press an empty place twice. What an empty place says is not in pictures, on paper or while presenting.
- **Change the layout or the size**: with nothing chosen, use “Slide” in the panel on the right. The size is 16 to 9 or 4 to 3. Another layout keeps the texts that are written.

### Colors and fonts

“Theme” in the panel on the right has six sets of colors and fonts for all slides. What got another color or font by hand keeps it.

The colors are [styles](design.md#styles) of the drawing. Change one there, and all slides follow.

### A talk as a text

The window begins with a talk that asks others to decide something: what is wrong, what could be done, how that would look, and what is to be decided. Write yours over it, in Markdown.

- **Begin the next slide**: put three dashes on a line of their own. In a text without them, each heading begins one.
- **Choose a layout**: it goes by what is on the slide. A heading `#` with a line or two is a title slide, `###` headings stand beside each other as columns, and one sentence alone is written large.
- **Tables and diagrams**: tables become tables, and blocks of `mermaid`, `plantuml` and `sql` become shapes. All of them can be edited.
- **Show a page of the drawing**: write `![](#Page-1)`.
- **Notes for the speaker**: write `<!-- … -->`.
- **Theme and size**: write `theme: night` or `size: 4:3` between two lines of dashes at the very top.

An AI makes slides of the same text in [a file](./ai.md#slides), and there they follow the text.

### A diagram on a slide

A slide can show another page of the same drawing. It is drawn anew when that page is changed, so the plan in your talk is always the plan as it is now.

With nothing chosen, press the plus button at “Show a page of this drawing” in the panel on the right, and choose the page. To change the diagram, choose it on the slide and press “Open the page”.

Only the slides are shown and printed. To hand out the pages with the diagrams too, choose “All pages” at “Pages” in “Print or save as PDF…”.

### Things that come up

Choose something on a slide, and say under “Coming up” in the panel how it comes: it appears, fades in, or rises. While you present, each press brings the next one.

- **Bring several together**: choose them together. “Together with others” joins them later.
- **Change the order**: press the arrows.
- **See the order**: with nothing chosen, the panel lists it.

### Files for PowerPoint

Download the drawing as PowerPoint (.pptx) from the File menu. Shapes, texts, tables, charts, pictures, links and speaker notes can be changed in PowerPoint too, and a line follows the shapes that it is tied to.

What PowerPoint does not have is replaced by something that looks the same. The [fine points](#in-powerpoint) say how.

## Presenting the pages

“Present the pages” in the File menu shows the page over all of the window. With slides, the button “Present” in the bar does the same. Another button fills the whole screen.

| To do this              | Do this                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Go on                   | The right arrow, Page Down or Space. On a slide, a click or a swipe too              |
| Go back                 | The left arrow, Page Up or Shift+Space                                               |
| Go to the first or last | Home, End                                                                            |
| Zoom and move           | The wheel or two fingers zoom, and a drag moves the drawing. A slide cannot be moved |
| Follow a link           | Press the shape with the link                                                        |
| End it                  | Esc                                                                                  |

### Speaker view

“Speaker view” opens a window of its own with the page, the next one, your notes and the time. Leave it on your screen, and put the slides on the one that the others see. You can turn the pages in either.

Write the notes under “Speaker notes” in the panel on the right, while nothing on the slide is chosen.

### Drawings that move when their page opens

To show a plan piece by piece, for example, a page can move by itself when it comes. With nothing chosen, add steps under “When the page opens” in the format panel: hide everything, show one shape after the other, make one stand out, or go to it. “Try it” shows how it looks.

The steps begin again at the end, unless you take that away.

## Fine points

### While editing and presenting

- A picture, a printed page and a PDF have exactly the size of the slide. Slides stay white in the dark theme.
- While you edit, in pictures and on paper, everything that comes up is there from the start.
- What lies in a container or a group comes up with it, and a line with the last of the shapes that it is tied to.
- If the page of a diagram is deleted, the last picture of it stays on the slide.
- Tables, charts and diagrams that you add to a slide with only a title or an empty text take the free place on it.
- A talk shows the drawing as it was when it began. What lies beside a slide is not seen.
- Who asked the system for less motion does not see things fade or move.
- To follow a link with the keyboard, choose the first shape with Enter and the next with Tab, and press Enter on the one with the link.
- In a `.drawio` file a slide is a page with paper of its size, and “When the page opens” is the animation of the page that draw.io has.

### In PowerPoint

- Formulas, components of a catalog and frames that cut off what sticks out become pictures. A picture of a component shows its frame and its name.
- “Edit Data” opens the numbers of a chart in Excel. A chart that is turned or drawn as if by hand becomes a picture.
- A shape or a line that PowerPoint does not know becomes a free form. A line of that kind does not follow a shape.
- “Coming up” becomes an animation. A part of a group that would come by itself is there at once.
- What flows along a line stands still. PowerPoint takes other fonts for those that a computer does not have, so a text can break at another word.
- A page that is no slide becomes one too. A page that a slide shows is only there, as a picture.
