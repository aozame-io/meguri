# Shapes, icons and pictures

What can be put on a page: the list of shapes, templates to begin with, icons of clouds and networks, pictures, and shapes of your own.

## The list of shapes

The list has the shapes in fifteen kinds: general ones, screens, containers, the signs of flowcharts, those of
UML, entities and their relations, those of BPMN, the devices of a network, clouds, Kubernetes, floor plans, circuits,
value streams, arrows, and figures and signs. “More kinds” at the end holds those that few need: BPMN, Kubernetes, floor plans,
circuits, value streams, arrows, and figures and signs.
“On this page” at the top has the shapes that the page uses already, to take one more.

“Find a shape” above them looks through all kinds, also by what a shape stands for (“decision”, “database”) and by its
English name in any language. A shape that you press lands in the middle of what you see, or in the container that is chosen. Where a shape stands there, it comes beside that one. Then the next letters you type are
its text. Enter in the search adds the first shape that was found, and Alt+Enter joins it to the chosen one, so that many can be
added without the mouse. A new box gets a little wider when only a letter or two would be left in its last line. One that was
given another size keeps it.

A shape that you drag from the list onto a line comes between the two that it joins: the line becomes two, and what is
written on it stays with the first. Where the two stand too near, what comes after them makes room. With Alt, a press in the list joins the new shape with the chosen one, on the side
that the others after it stand on, or else below it. Below an icon stands its name, so there it comes on the right.

“Screens” has frames with the size of a phone, a tablet and a computer, for drawing the pages of an app, and a dialog that comes on top of them. Each new one, and
each copy of one, stands beside those that are there, with its name over it. To give it another name, double-click the name or its line in
[the list of what is on the page](basics.md#the-list-of-what-is-on-the-page). A press on the name chooses the screen. The names are only seen while you edit, and tell the
way in “Try the screens”.

A frame gets another size by name: choose it, and take one from “Size of the frame” in the format panel. There are papers from A5 to
A3, B4 and B5, postcards and business cards, phones, tablets, computers, and pictures for the web such as a square post or the
preview of a link. “Swap width and height” lays it on its side. “Paper” in “Screens” is a frame that begins as A4, and frames of
different sizes can stand on one page. What lies in a frame stays where it is, unless it [goes by a side](arrange.md#when-a-container-gets-another-size).
On paper, 100 pixels are one inch, as on [the paper of a page](export.md#paper-and-background).

A “Section” is a box with a title around screens that belong together. Choose the screens and take “Put a section around it”
from “Order and groups” or from the menu of a right click: they stay where they are. They move along with the section, and are tried as
those outside of one. When a screen in it is copied, or another one is added, the section gets larger. The sign at its corner folds it to its title.
A line that leads to a section goes back to the screen that was seen last in it, and before any was seen to its “One to begin with”, or
else to the first one. That is how tabs work in many apps.

To make another shape of one that is on the page, choose it and press “Change the shape” in the format panel or in the menu of a right click. It keeps its
place, its size, its text, its lines, and the look that was given to it. Several can be changed at once. Containers,
tables, texts and pictures stay what they are.

A diamond grows around its middle when its text would stand over the slopes, both when a shape becomes a diamond and when
you write on one. A long text wraps between the slopes.

The arrow beside a shape adds the same shape, joined with a line. After a diamond or a terminator comes a rectangle for the
next step, with the size and the colors of the one before the diamond if there is one. Out of a lane it goes into the lane
beside it, and beside a table comes an empty one with as many rows and columns. There is no arrow where a line comes in.

A class comes with its title, a row for its fields and one for its methods. They are texts in a container, so press one
twice to write in it, and copy a row for the next field. A “List” from the containers gets longer by itself with each text that
you put into it.

An entity relationship diagram has two ways to be drawn: with a [table](database.md#tables-of-a-database) for each entity, or with the shapes under “Entities and
relations”, where attributes stand around their entity. There, a double edge says that something is weak, an underline that
it is the key, and dashes that it is worked out from others.

For a sequence diagram, place lifelines side by side and draw the messages between their dashed stems. A message stays
at the height where you let its end go, and moves with the lifeline.

## Templates

“Insert a template” in the File menu has drawings to begin with: the screens of an app to try, flows, the parts and steps of software, and
ideas and plans, such as a mind map, a board of tasks and a timeline. The one you press goes on the page below what is
there already, in the language of the editor, and is made of ordinary shapes and lines. With the [logos of AWS](#the-logos-of-aws), the
common architectures are there too.

A page with nothing on it shows a button for this too, until the first shape is there. “Find a shape” finds them by their name as well: “organization” or “mind map”.

## A process in BPMN

“BPMN”, under “More kinds” in the list, has events, tasks, gateways, data and conversations. Choose one on the page, and “BPMN” in the format
panel changes what it says:

- **Event**: where it stands (start, intermediate, on the edge of a task, end) and its sign, such as a message or a
  timer. An event that sends something has a filled sign, and one that does not interrupt its task has a dashed edge.
- **Task**: who or what does it, its edge (call, transaction, event subprocess), and the marks at its foot, such as
  “Repeats” or “Has steps inside”.
- **Gateway**: exclusive, parallel, inclusive, by event, or complex.
- **Data**: input or output, and whether there are several.

Pools and lanes are under “Containers”. The editor does not check whether a process follows the rules of BPMN, and it
neither reads nor writes `.bpmn` files. In a `.drawio` file, these shapes are the ones that draw.io has.

## The devices of a network

“Network” in the list has computers, servers, routers, switches, firewalls and more. The text of a device stands under
it, and lines end at the box around its picture. The colors are those of “Look”, as for any other shape.

The pictures are our own. A file of draw.io with its network shapes shows the picture that comes closest to each, and
keeps the name it had: opened in draw.io again, it has the pictures of draw.io.

## Clouds and clusters

“Cloud” in the list has what a system in a cloud is made of: virtual machines, functions, containers, storage, queues,
gateways and more. “Kubernetes” has pods, services, volumes and the rest of a cluster. They belong to no provider, but
“Find a shape” knows the names of many services too: “s3” finds “Object storage”, below the logo of Amazon S3 where the app has that.

A `.drawio` file with icons of AWS, Azure, Google Cloud or Kubernetes shows the picture of ours for the same kind of thing, in
the color of the icon, and keeps the name: opened in draw.io again, it has its icons. Icons that have no such picture are
rectangles. In draw.io a new shape of “Cloud” is a plain box with its text, and one of “Kubernetes” has the icon of
Kubernetes.

“Floor plan” has walls, doors, windows, stairs and furniture, “Circuit” has resistors, batteries, transistors, logic gates
and more, and “Value stream” has the signs for steps, stock and how goods are moved. draw.io has shapes with the same names,
so a `.drawio` file of them shows the same kind of thing there.

The icons of Azure, Google Cloud and Kubernetes are not in meguri. If you may use the official ones, open their files as a list
of shapes of your own.

### The logos of AWS

The app has the [AWS Architecture Icons](https://aws.amazon.com/architecture/icons/) under “AWS” in the list. “Find a shape”
finds them by their names, short or long, and by what they are for: “s3”, “load balancer”, “queue”. They are loaded when you
open “AWS” or look for something.

- **Services**: a press puts the logo on the page, with its name below it. Alt and a press joins it to the chosen shape.
- **Groups**: AWS Cloud, account, Region, Availability Zone, VPC, subnets, security group, Auto Scaling group and more, in the
  colors of AWS. What you put into one moves along with it. A group goes around the shapes that are chosen, so choose the
  servers and press “Private subnet”. With nothing chosen it is empty, and goes behind what is there.
- **Common architectures**, also under “Insert a template”: a web application in two zones, containers on Fargate, an API without servers, a static website, work
  through a queue, and a data lake. They are normal shapes and lines to change as you like.

“People, devices and things” has dark icons and white ones. Each has the paper behind it that it can be seen on, also in the
dark theme.

A `.drawio` file with icons of AWS (those named `mxgraph.aws4.…`) shows these logos too, also in the corners of its groups.
The names stay in the file. An icon keeps our own picture when there is no logo for its name, and also when it has another
color, runs into another color, is turned over or is drawn as if by hand: the license allows no changed logos.

AWS gives these pictures out under the license
[CC BY-ND 2.0](https://github.com/awslabs/aws-icons-for-plantuml#license-summary). meguri has them unchanged, and its own
license does not cover them. AWS lets its customers and partners make architecture diagrams with them. meguri is not made or
endorsed by AWS.

## Pictures

Paste a picture, let its file go over the drawing, or press “Picture or video from a file” in the list of shapes. PNG, JPEG,
GIF, WebP, AVIF and SVG can be shown. A picture larger than 400 pixels is made smaller on the page, and goes into the
file as it is, so large pictures make large files. The text of a picture stands below it.

With a picture chosen, “Picture” in the format panel says how it lies in its frame: all of it, filling the frame, or stretched to
the form of the frame. “Light and color” in it changes the brightness, the contrast, the saturation and the warmth. The picture in the
file stays as it is, and “Back to its own colors” takes the change back.

A video (MP4 or WebM, up to 20 MB) comes in the same way. While you edit, it is one picture from the video with a sign on it. It
plays in “Try the screens” and when you [present the pages](slides.md#presenting-the-pages), and what stands before it in the drawing is seen
before it. At first it starts by itself, without a sound, and begins again at its end. “Video” in the format panel has “Starts when it is pressed”, “Stops
at its end” and “With sound”. While you try the screens, a press stops it and another one lets it go on; when you present, it always
starts by itself. Where the browser does not let one with sound begin by itself, it waits for a press. The video is in the file of the
drawing, and pictures and prints have the one picture of it. A moving GIF comes in as a picture, and moves in “Try the screens”.

Double-click a picture, or press “Crop" in the panel, to cut a part out. All of the picture is then seen faintly, the
handles cut, and a drag on the picture pushes it along behind the frame. Escape, Enter or a press elsewhere is the end of it, and
“Show all again” takes the crop back. The file keeps the whole picture: when a part of it is not for others to see, cut the picture itself before you put it in. To write under a picture,
choose it and type.

An SVG can become shapes that you change one by one: choose it and press “Turn into shapes”, or paste the text of an SVG file. Its
forms, colors, gradients and texts come along. Clip paths, masks, patterns and filters do not, and pictures in it only when they
are in the file. The button is not there for a picture that is cropped or has a text under it.

HTML comes in as a picture of how it looks: paste its text, let an `.html` file go over the drawing, or press “Picture of HTML” in the list of
shapes, where you can also say how wide it is laid out. Paste the HTML and CSS of a component to have it in the drawing as it looks.
The picture keeps its HTML, also in the file, and “Edit the HTML” in the format panel changes it and draws it again. It is drawn
once, in three times its size, and goes into exports and prints as any other picture. Scripts do not run, and nothing is loaded from other sites: pictures, styles and
fonts have to be in the HTML itself, and a gray box is where a picture is missing. The editor says what is not in the picture. A page
longer than 5,000 pixels is cut off there. Text that is copied from a web page still comes in as text.

“Rounded corners” cuts the corners of a picture. For a circle, as for the face of somebody, make the frame a square, choose
“Fill the frame”, and give it a “Corner radius” of half its width or more.

“Fill” under “Look” is behind the picture, “Line” is its border, and the shadow follows what can be seen of it.

In `.drawio` files a stretched picture and a crop are kept in the words of diagrams.net. “Fill the frame” is our own: there
all of the picture is seen. A picture in SVG that has no `viewBox` is stretched instead of filling the frame.

## Shapes of your own

“My shapes”, below the list of shapes, keeps what you use often. Choose something on the page, several things with the
lines between them too, and press the button with the plus sign. What is kept goes on the page like the other shapes:
press it, or drag it to its place. The menu beside it opens and downloads a library, the `.xml` file in which
diagrams.net keeps shapes as well.
The app keeps them for all of its drawings.

## Links and data

At the end of the format panel, a shape or a line can be given a link, a tooltip and data.

- A link goes to an address, or to another page of the drawing. Only `http`, `https` and `mailto` links are opened;
  `example.com` counts as `https://example.com`. Any other link stays in the file and does nothing. While you edit, the
  button beside the link opens it. Where the drawing is only looked at, a click on the shape does, and so does Enter once it is chosen. An
  address opens in a new tab.
- Once the page has [tags](arrange.md#tags), a link can also show or hide all that have one, such as the parts of a server that a
  press on it brings up. While you edit, that is an edit like any other. Where the drawing is only looked at, it only changes what the one who
  looks sees, until another page is shown. In a `.drawio` file these are the actions of diagrams.net; of those that a file
  brings along, all but `flow` and `explore` work, and what is not known stays in the file.
- “Do something here…” makes a link of steps, one after the other: show, hide, set the opacity, change the look, make stand
  out for a moment, go to a place, wait, or turn the page. Each step is for everything, for a tag, or for one thing by its
  name. A step waits until the one before it has ended, or begins together with it when you say so. For “Change the look”,
  give the key that a `.drawio` file has for it, such as `fillColor`. Another press ends what still goes on, and who wants
  less motion sees each step at its end.
- A tooltip comes up while the pointer rests on the shape. Without one, the data comes up.
- Data are values with a name, such as `owner` and `Mika`. A name begins with a letter and has no spaces.

With “Fill in %name% in the text”, the data stands in the text: `Shop: %owner%` is drawn as `Shop: Mika`. A name that the
shape does not have is looked up in the containers around it. `%page%` is the name of the page, `%id%` the id of the shape,
and `%%owner%` is drawn as `%owner%`.

The download as SVG puts the links that may be opened and the tooltips into the picture. Data goes there only
as a part of a text or a tooltip. In a `.drawio` file, all of it is where diagrams.net has it.
