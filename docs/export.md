# Pictures, printing and PDF

“Export (PNG, SVG, HTML)…” in the File menu shows the picture before it is downloaded. There you choose the kind of file.
“More settings” has the rest: its size in pixels, the margin, whether something is behind it, colors for a dark page, and
whether the grid is drawn too. Pick “Transparent” for a picture that goes on a slide or a colored page.

For an SVG, “Colors for” can be “The screen of the reader”: the drawing is light on a light screen and dark on a dark one, as in a
README. Programs that do not know this show the light colors. “Copy the code” puts the SVG on the clipboard as text, to paste it into a
page or a design tool.

The kind “React” makes a component: a `.tsx` file with the picture in it, for the documents or the pages of an app. It needs no
other package than React, and takes what an `svg` takes, such as `className` and `width`. It does not know the drawing: export it
again after a change.

With “Can be opened and edited again” under “More settings”, a PNG or SVG (`.drawio.png` and `.drawio.svg`) looks like any other picture in a
README or a wiki, and carries the whole drawing, which this editor and diagrams.net open. Whoever gets such a picture gets
every page of the drawing with it.

While something is chosen, “Shows” can say that the picture has only that, with all that lies in it. A line comes along when
it is chosen too.

Besides PNG and SVG there are JPEG and WebP, with a quality to say how large the file may get; Safari cannot make WebP. Where
[lines flow](lines.md#lines-on-which-something-moves) or [shapes move](looks.md#shapes-that-move-by-themselves), a GIF shows that where no SVG can be shown, such as in a chat.
In an SVG the shapes move by themselves wherever it is shown, also in a README, unless you take the check mark at “Shapes move” away.
There is a video too, as MP4 or WebM: it is smoother than a GIF, has all colors, and goes on a slide or into a post. The list has the kinds
that your browser can make. A video lasts up to 20 seconds, and what goes round and round is shown for four seconds at least.

The kind “HTML” makes one file with all pages that opens in any browser, for those who only
look at the drawing. They move about in it, zoom, look for texts, go from page to page, and follow the links of the shapes. Lines flow
and shapes move in it. The editor is not in it, so the file is small: a drawing with a few dozen shapes has 20 to 50 KB. It follows the light or dark
theme of the reader. The drawing itself, with its comments and what is hidden in it, is only in the file with “Can be opened and edited again”. The HTML that diagrams.net exports is opened too.

[Slides](slides.md#slides) fill the window in it: the arrow keys, the space bar and a click go on to the next one, and “Full screen” leaves nothing else in sight. What comes up one by one is there from the start.

Nothing that is written in a drawing can run in the file: the browser is told to run no script but the small one that moves the drawing. Where not even
that is allowed, the pages stand below each other. Folding containers and links that do something on the page need the editor.

On a page with [screens](screens.md#screen-flows), the kind “HTML/CSS/JS” makes a page of the web of them: a ZIP with `index.html`,
`style.css`, `script.js` and the pictures. Open `index.html`, and the screens go on when you press them, without a server.
`index.html#name` begins with another screen, by its name in the file. The code is made to be read and built on: stacks are flexible boxes and grids, named
colors are variables, places to press are buttons, and each thing that happens is one line of the script.
You can try it in the window before you download it. What styles remember is `state` at the top of the script, and conditions ask it. Where several lines without a condition begin at one place, a press lists the ways to choose from. All variants that a component may become are in the page, and one of them is seen. Shapes that move from screen to screen fade over instead. A video that leads on when it is pressed plays there too, as does one with a text on it. The buttons of a game controller work as well.

“Edit as XML…”, under “Text and XML” in the File menu, shows all pages as a `.drawio` file has them, to look something up or to replace it everywhere. “Take the
changes” is one step that “Undo” takes back.

To hand over the same pictures again and again, such as the icons and banners of an app, say it at the shapes themselves.
Choose a shape and press the plus sign under “Export” in the format panel: a PNG in one to four times its size, or an SVG,
and as many of them as you need. “Download these” gives those of what is chosen, and “Download all exports” in the File menu
those of all pages. More than one file comes as a ZIP archive.

A picture has the shape with what lies in it, no margin, and nothing behind it. Its file is called like the shape in the
list of contents, with `@2x` for one in twice the size. The copies of a [component](design.md#components) are not exported with it.
A `.drawio` file keeps the exports in a word of its own.

“Print or save as PDF…” asks for the paper, shows how the drawing lies on it, and then opens the browser's window for
printing. Choose “Save as PDF” there to get a file. Texts and lines stay sharp at any zoom.

- **As large as the drawing**: each page is on a sheet of its own size. This suits a PDF that is read on a screen.
  Firefox may take the paper of its own window instead; then choose one of the papers here.
- **As set for the page**: the sheets that the [page has itself](#paper-and-background). This comes first when a page has some.
- **One sheet for each frame**: each frame is on a sheet of its own size, without what is around it. A frame of
  A4 becomes a page of A4, and one of B4 beside it a page of B4 in the same PDF. A page without frames is printed as it is.
- **A4, Letter and others**: “Fit on one sheet” makes a large drawing smaller. “Fit the width” and “In percent” spread it
  over many sheets, which you can put together to a poster. Red lines in the preview show where a sheet ends.

`name` is the name of all these files, without the end.

## Paper and background

With nothing chosen, “Paper and background” in the format panel says on what paper the page is for: A4, Letter and others,
or a size in millimetres. The drawing then shows where each sheet ends, and there are as many sheets as it needs. Printing
takes just these sheets, in their real size. Other pictures leave the paper out.

Behind the drawing can lie a picture from a file, or another page, such as a frame with a title that many pages share. A
change to that page is seen on all of them. What lies behind cannot be chosen by a press, and it comes along in pictures and
on paper. What lies behind the other page itself is not shown.

In a `.drawio` file both are kept as the page view and the background image of diagrams.net. A picture that is only a link
is kept, but not fetched or shown. A [slide](slides.md#slides) has its own size and background, and not this part.
