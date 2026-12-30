# Pictures, printing and PDF

How to make a picture or a file of a drawing and hand it to others.

## Which kind to take

“Export (PNG, SVG, HTML)…” in the File menu shows the picture before it is downloaded. For a PDF, choose “Print or save as PDF…”.

| To do this                            | Take                                       |
| ------------------------------------- | ------------------------------------------ |
| Paste it into a chat or a document    | PNG                                        |
| Put it in a README or on a web page   | SVG                                        |
| Show a drawing that moves             | GIF, or a video (MP4, WebM)                |
| Let others look at all pages          | [HTML](#html-to-look-at)                   |
| Print it, or hand out a PDF           | [Print or save as PDF](#printing-and-pdf)  |
| Run the screens you drew in a browser | [HTML/CSS/JS](#screens-as-html-css-and-js) |
| Put it in an app made with React      | React                                      |
| Let others edit it too                | [The file of the drawing](files.md) itself |

## Making a picture

At first you choose only the kind. “More settings” has the size, the margin, the background, colors for a dark page, and whether the grid is drawn too.

- **Without a background**: pick “Transparent” for a picture that goes on a slide or a colored page.
- **Only a part**: choose shapes before you open the window, and “Shows” can say that the picture has only those.
- **For light and dark screens**: with an SVG, “Colors for” can be “The screen of the reader”. This suits a README.
- **As code**: “Copy the code” copies an SVG as text.
- **A smaller file**: take JPEG or WebP, and a lower quality.

### Pictures that can be edited again

A PNG or an SVG can have “Can be opened and edited again” under “More settings”. It looks like any other picture, but has the drawing in it. meguri and draw.io can open and change it.

::: warning Whoever gets such a picture gets every page of the drawing
Leave this off when there are pages or comments that are not for them.
:::

### Moving pictures and videos

A drawing with [lines that flow](lines.md#lines-on-which-something-moves) or [shapes that move](looks.md#shapes-that-move-by-themselves) moves in these files too:

- **SVG** moves wherever it is shown, also in a README. Take the check mark at “Shapes move” away to hold it still.
- **GIF** also moves where no SVG can be shown, such as in a chat.
- **A video** is smoother than a GIF and has all colors. It lasts up to 20 seconds.

### The same pictures again and again

For pictures that you hand out often, such as the icons and banners of an app, keep the settings with the shape. Choose it and press the plus sign under “Export” in the format panel, for a PNG in one to four times its size, or an SVG.

“Download these” gives the pictures of what is chosen, and “Download all exports” in the File menu those of all pages. More than one comes as a ZIP.

## HTML to look at

The kind “HTML” makes one file with all pages. Those who get it only open it in a browser. They can move about, zoom, look for texts, go from page to page and follow links. [Slides](slides.md#slides) fill the window.

They cannot edit it. The drawing itself is only in the file with “Can be opened and edited again”, and then its comments and what is hidden are in it too.

## Screens as HTML, CSS and JS

On a page with [screens](screens.md#screen-flows), there is the kind “HTML/CSS/JS” too. Open `index.html` from the ZIP, and the screens go on when you press them. It needs no server. You can also try it in the window before you download it.

The code is made to be read and built on:

- Auto layouts are flexible boxes and grids, named colors are variables, and places to press are buttons.
- Each thing that happens is one line of `script.js`. What is remembered is in `state` at its top.
- `index.html#name` begins with the screen of that name.

## Printing and PDF

“Print or save as PDF…” lets you choose the paper and shows how the drawing lies on it. Then the browser opens its own window for printing: choose “Save as PDF” there to get a file. Texts and lines stay sharp at any zoom.

- **As large as the drawing**: each page is on a sheet of its own size. This suits a PDF that is read on a screen.
- **As set for the page**: the sheets that the [page has itself](#paper-and-background).
- **One sheet for each frame**: each frame is on a sheet of its own size. Frames of A4 and B4 go into one PDF.
- **A4, Letter and others**: “Fit on one sheet” makes a large drawing smaller. “Fit the width” and “In percent” spread it over many sheets, which you can put together to a poster.

## Paper and background

With nothing chosen, “Paper and background” in the format panel says on what paper the page is for: A4, Letter and others, or a size in millimetres. The drawing then shows where each sheet ends, and is printed just so, in its real size.

Behind the drawing can lie a picture, or another page. Draw a frame with a title on one page, for example, and put it behind the others. A change to it is seen on all of them.

## Fine points

- With only a part exported, a line comes along when it is chosen too.
- The list has only the kinds that your browser can make. Safari cannot make WebP.
- “React” makes a `.tsx` file with the picture in it. It needs no other package than React, and takes what an `svg` takes, such as `className`. Export it again after a change.
- Pictures that are set at a shape have no margin and no background. The file is called like the shape, with `@2x` for one in twice the size. The copies of a [component](design.md#components) are not exported with it.
- In a file of “HTML”, containers do not fold, and links that do something on the page do nothing. Nothing that is written in a drawing can run as a program there.
- In “HTML/CSS/JS”, shapes that move from screen to screen fade over instead. Where several lines without a condition begin at one place, a press lists the ways to choose from.
- Firefox may take the paper of its own window for “As large as the drawing”. Then choose one of the papers in the window of meguri.
- Pictures leave the ends of the sheets out. What lies behind the drawing comes along in pictures and on paper.
- A [slide](slides.md#slides) has its own size and background, and not “Paper and background”.
- “Edit as XML…”, under “Text and XML” in the File menu, shows all pages as a `.drawio` file has them, to look something up or to replace it everywhere.
